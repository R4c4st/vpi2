/* Moteur de mise en page A4 sans dépendance, avec deux sorties qui partagent la même API :
   - PdfDoc    : écrit un vrai fichier PDF (Helvetica, images JPEG)
   - CanvasDoc : dessine les mêmes pages à l'écran (aperçu avant export)
   Unités : points PDF (1/72 pouce), origine en haut à gauche, y = ligne de base du texte. */
import { canvasToBytes } from '../core/images.js';

// Largeurs Helvetica (AFM) des caractères 32..126, en 1/1000 em
const WIDTHS = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,
  556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,
  667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,
  278,278,278,469,556,333,
  556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,
  334,260,334,584];
const SPECIAL = { '’': '\x92', '‘': '\x91', '“': '\x93', '”': '\x94', '–': '\x96', '—': '\x97',
  '…': '...', '€': '\x80', 'œ': '\x9C', 'Œ': '\x8C', '•': '\x95', ' ': ' ', ' ': ' ' };

/** Texte → WinAnsi (accents français conservés, le reste translittéré). */
function enc(str) {
  let out = '';
  for (const ch of String(str ?? '')) {
    if (SPECIAL[ch] !== undefined) { out += SPECIAL[ch]; continue; }
    const c = ch.codePointAt(0);
    if (c === 10 || c === 13 || c === 9) { out += ' '; continue; }
    if (c < 32) continue;
    if (c < 256) { out += ch; continue; }
    const base = ch.normalize('NFD')[0];
    out += (base && base.codePointAt(0) < 256) ? base : '?';
  }
  return out;
}
function charW(code) {
  if (code >= 32 && code <= 126) return WIDTHS[code - 32];
  if (code >= 192) { const b = String.fromCharCode(code).normalize('NFD').charCodeAt(0); if (b >= 32 && b <= 126) return WIDTHS[b - 32]; }
  return 556;
}
const pdfEsc = s => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
const n = v => (Math.round(v * 100) / 100).toString();

class Layout {
  W = 595.28; H = 841.89;
  tw(str, size, bold) {
    const s = enc(str); let w = 0;
    for (let i = 0; i < s.length; i++) w += charW(s.charCodeAt(i));
    return w / 1000 * size * (bold ? 1.06 : 1);
  }
  /** Découpe un texte en lignes tenant dans maxW. */
  wrap(str, maxW, size, bold) {
    const lines = [];
    for (const para of String(str || '').split(/\r?\n/)) {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { lines.push(''); continue; }
      let line = '';
      for (const w of words) {
        const t = line ? line + ' ' + w : w;
        if (this.tw(t, size, bold) <= maxW) { line = t; continue; }
        if (line) lines.push(line);
        if (this.tw(w, size, bold) > maxW) {
          let part = '';
          for (const ch of w) { if (this.tw(part + ch, size, bold) > maxW) { lines.push(part); part = ''; } part += ch; }
          line = part;
        } else line = w;
      }
      lines.push(line);
    }
    return lines;
  }
  /** Tronque avec « … » si le texte dépasse maxW. */
  fit(str, maxW, size, bold) {
    if (this.tw(str, size, bold) <= maxW) return str;
    let s = String(str);
    while (s.length > 1 && this.tw(s + '…', size, bold) > maxW) s = s.slice(0, -1);
    return s.trimEnd() + '…';
  }
}

export class PdfDoc extends Layout {
  constructor(meta = {}) { super(); this.meta = meta; this.pages = []; this.images = []; this.cur = null; }
  get pageCount() { return this.pages.length; }
  addPage() { this.cur = { ops: [], imgs: [] }; this.pages.push(this.cur); }
  setPage(i) { this.cur = this.pages[i]; }
  rgb(c) { return c.map(v => n(v / 255)).join(' '); }
  text(str, x, y, o = {}) {
    const size = o.size || 10, col = o.color || [20, 28, 46];
    let xx = x;
    if (o.align === 'right') xx = x - this.tw(str, size, o.bold);
    else if (o.align === 'center') xx = x - this.tw(str, size, o.bold) / 2;
    this.cur.ops.push(`BT /${o.bold ? 'F2' : 'F1'} ${n(size)} Tf ${this.rgb(col)} rg ${n(xx)} ${n(this.H - y)} Td (${pdfEsc(enc(str))}) Tj ET`);
  }
  rect(x, y, w, h, o = {}) {
    const ops = [];
    if (o.fill) ops.push(`${this.rgb(o.fill)} rg`);
    if (o.stroke) ops.push(`${this.rgb(o.stroke)} RG ${n(o.lw || 0.8)} w`);
    ops.push(`${n(x)} ${n(this.H - y - h)} ${n(w)} ${n(h)} re ${o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S'}`);
    this.cur.ops.push(ops.join(' '));
  }
  line(x1, y1, x2, y2, o = {}) { this.poly([[x1, y1], [x2, y2]], o); }
  poly(pts, o = {}) {
    const path = pts.map((p, i) => `${n(p[0])} ${n(this.H - p[1])} ${i ? 'l' : 'm'}`).join(' ');
    this.cur.ops.push(`${this.rgb(o.color || [200, 208, 222])} RG ${n(o.lw || 0.6)} w 1 J 1 j ${path} S`);
  }
  /** Place un canvas (converti en JPEG) dans le cadre x, y, w, h. */
  async image(canvas, x, y, w, h, q = 0.82) {
    const id = this.images.length;
    this.images.push({ bytes: await canvasToBytes(canvas, q), pw: canvas.width, ph: canvas.height });
    this.cur.imgs.push(id);
    this.cur.ops.push(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(this.H - y - h)} cm /Im${id} Do Q`);
  }
  output() {
    const parts = [], offs = []; let pos = 0;
    const push = d => { const u = typeof d === 'string' ? Uint8Array.from(d, c => c.charCodeAt(0) & 255) : d; parts.push(u); pos += u.length; };
    const obj = (num, body) => { offs[num] = pos; push(`${num} 0 obj\n`); body(); push('\nendobj\n'); };
    const imgBase = 6, pageBase = imgBase + this.images.length;
    const pageIds = this.pages.map((_, i) => pageBase + i * 2);
    const d = new Date(), z = v => String(v).padStart(2, '0');
    const stamp = `D:${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
    // les métadonnées n'utilisent pas le même encodage que le texte : on reste sur des caractères simples
    const plain = v => enc(String(v).replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')).replace(/[\x80-\x9F]/g, '');
    const info = k => this.meta[k] ? `/${k[0].toUpperCase() + k.slice(1)} (${pdfEsc(plain(this.meta[k]))}) ` : '';
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, () => push('<< /Type /Catalog /Pages 2 0 R /Lang (fr-FR) >>'));
    obj(2, () => push(`<< /Type /Pages /Count ${this.pages.length} /Kids [${pageIds.map(i => i + ' 0 R').join(' ')}] >>`));
    obj(3, () => push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'));
    obj(4, () => push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'));
    obj(5, () => push(`<< ${info('title')}${info('author')}${info('subject')}/Creator (SnapNote) /Producer (SnapNote) /CreationDate (${stamp}) >>`));
    this.images.forEach((im, i) => obj(imgBase + i, () => {
      push(`<< /Type /XObject /Subtype /Image /Width ${im.pw} /Height ${im.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`);
      push(im.bytes); push('\nendstream');
    }));
    this.pages.forEach((pg, i) => {
      const pid = pageIds[i], cid = pid + 1;
      const xo = pg.imgs.length ? `/XObject << ${pg.imgs.map(k => `/Im${k} ${imgBase + k} 0 R`).join(' ')} >>` : '';
      obj(pid, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(this.W)} ${n(this.H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> ${xo} >> /Contents ${cid} 0 R >>`));
      const content = pg.ops.join('\n');
      obj(cid, () => { push(`<< /Length ${content.length} >>\nstream\n`); push(content); push('\nendstream'); });
    });
    const total = pageBase + this.pages.length * 2, xref = pos;
    let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
    push(x);
    push(`trailer\n<< /Size ${total} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
}

export class CanvasDoc extends Layout {
  constructor(scale = 1.5) { super(); this.scale = scale; this.pages = []; this.ctx = null; }
  get pageCount() { return this.pages.length; }
  addPage() {
    const c = document.createElement('canvas');
    c.width = Math.round(this.W * this.scale); c.height = Math.round(this.H * this.scale);
    const x = c.getContext('2d'); x.scale(this.scale, this.scale);
    x.fillStyle = '#fff'; x.fillRect(0, 0, this.W, this.H);
    this.pages.push(c); this.ctx = x;
  }
  setPage(i) { this.ctx = this.pages[i].getContext('2d'); }
  css(c) { return `rgb(${c.join(',')})`; }
  text(str, x, y, o = {}) {
    const c = this.ctx, size = o.size || 10;
    c.font = `${o.bold ? '700 ' : ''}${size}px Helvetica, Arial, sans-serif`;
    c.fillStyle = this.css(o.color || [20, 28, 46]); c.textBaseline = 'alphabetic';
    let xx = x; const w = this.tw(str, size, o.bold);
    if (o.align === 'right') xx = x - w; else if (o.align === 'center') xx = x - w / 2;
    c.fillText(String(str ?? ''), xx, y);
  }
  rect(x, y, w, h, o = {}) {
    const c = this.ctx;
    if (o.fill) { c.fillStyle = this.css(o.fill); c.fillRect(x, y, w, h); }
    if (o.stroke) { c.strokeStyle = this.css(o.stroke); c.lineWidth = o.lw || 0.8; c.strokeRect(x, y, w, h); }
  }
  line(x1, y1, x2, y2, o = {}) { this.poly([[x1, y1], [x2, y2]], o); }
  poly(pts, o = {}) {
    const c = this.ctx; c.strokeStyle = this.css(o.color || [200, 208, 222]); c.lineWidth = o.lw || 0.6; c.lineCap = c.lineJoin = 'round';
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
  }
  async image(canvas, x, y, w, h) { this.ctx.imageSmoothingQuality = 'high'; this.ctx.drawImage(canvas, x, y, w, h); }
}
