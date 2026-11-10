/* Mise en page du rapport. Écrit sur n'importe quel « document » (PdfDoc ou CanvasDoc).
   Pour ajouter une section : écrire une fonction et l'appeler dans buildReport(). */
import { PdfDoc, CanvasDoc } from './pdf.js';
import { Catalog } from '../core/catalog.js';
import { SET } from '../core/settings.js';
import { renderAnnotated, loadImage } from '../core/images.js';
import { countMat, projectStats, photosByZone, reportTitle, typeOf } from '../core/model.js';
import { PRIOS } from '../data/templates.js';
import { fmtDate } from '../core/util.js';

const NAVY = [10, 23, 48], BLUE = [24, 86, 214], DARK = [20, 28, 46], GREY = [96, 106, 124], LIGHT = [150, 158, 172];
const RULE = [216, 222, 233], PANEL = [243, 246, 251], AMBER = [196, 124, 0], GREEN = [20, 140, 84], WHITE = [255, 255, 255];
const M = 40;

function fitCanvas(src, size, pad = 0, bg = '#fff') {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, size, size);
  const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
  const k = Math.min((size - pad * 2) / sw, (size - pad * 2) / sh);
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, (size - sw * k) / 2, (size - sh * k) / 2, sw * k, sh * k);
  return c;
}

export async function buildReport(D, { project: p, photos: allPhotos }) {
  const CW = D.W - M * 2, S = p.report.sections, title = reportTitle(p);
  const photos = photosByZone(p, allPhotos);
  const st = projectStats(p, photos);
  const fsNote = [9, 10, 11.5, 13][SET.fs] || 10;
  let y = 0;

  const header = () => {
    D.text(D.fit(p.name, CW * 0.6, 8.5, true), M, 30, { size: 8.5, bold: true, color: GREY });
    D.text(title, M + CW, 30, { size: 8.5, color: LIGHT, align: 'right' });
    D.line(M, 37, M + CW, 37, { color: RULE });
    y = 60;
  };
  const newPage = () => { D.addPage(); header(); };
  const need = h => { if (y + h > D.H - 52) newPage(); };
  const section = (name, extra = '') => {
    need(64); y += 10;
    D.text(name, M, y, { size: 13, bold: true, color: BLUE });
    if (extra) D.text(extra, M + CW, y, { size: 9.5, color: GREY, align: 'right' });
    y += 7; D.line(M, y, M + CW, y, { color: RULE, lw: 0.8 }); y += 18;
  };
  const paragraph = (text, x, w, size, color = DARK) => {
    for (const l of D.wrap(text, w, size)) { need(size * 1.5); D.text(l, x, y, { size, color }); y += size * 1.42; }
  };
  const checkbox = (x, yy, done, color = GREEN) => {
    D.rect(x, yy - 8.5, 9.5, 9.5, { stroke: done ? color : LIGHT, lw: 0.9 });
    if (done) D.poly([[x + 2, yy - 4], [x + 4.2, yy - 1.6], [x + 7.8, yy - 6.6]], { color, lw: 1.5 });
  };

  /* ---------- page de garde ---------- */
  D.addPage();
  D.rect(0, 0, D.W, 138, { fill: NAVY }); D.rect(0, 138, D.W, 4, { fill: BLUE });
  let tx = M;
  if (SET.logo) {
    try { await D.image(fitCanvas(await loadImage(SET.logo), 280, 18), M, 34, 70, 70, 0.92); tx = M + 88; } catch {}
  }
  D.text(title, tx, 54, { size: 11, bold: true, color: [150, 187, 255] });
  D.wrap(p.name, CW - (tx - M), 21, true).slice(0, 2).forEach((l, i) => D.text(l, tx, 80 + i * 25, { size: 21, bold: true, color: WHITE }));
  if (p.ref) D.text('Réf. ' + p.ref, M + CW, 54, { size: 10, color: [176, 196, 235], align: 'right' });
  y = 172;

  const colW = (CW - 28) / 2;
  const infoCol = (x, rows) => {
    let yy = y;
    for (const [k, lines] of rows) {
      const vals = lines.filter(Boolean); if (!vals.length) continue;
      D.text(k, x, yy, { size: 8.5, color: GREY }); yy += 14;
      for (const v of vals) for (const l of D.wrap(v, colW, 11).slice(0, 2)) { D.text(l, x, yy, { size: 11, color: DARK }); yy += 14.5; }
      yy += 9;
    }
    return yy;
  };
  const yL = infoCol(M, [
    ['Client', [p.client]],
    ['Site', [p.site]],
    ['Interlocuteur', [p.contact.name, p.contact.phone, p.contact.email]],
  ]);
  const yR = infoCol(M + colW + 28, [
    ['Type de dossier', [typeOf(p).name]],
    ['Date', [fmtDate(p.created, false) + (fmtDate(Date.now(), false) !== fmtDate(p.created, false) ? ' — rapport édité le ' + fmtDate(Date.now(), false) : '')]],
    ['Rédigé par', [SET.author, [SET.title, SET.company].filter(Boolean).join(', '), [SET.phone, SET.email].filter(Boolean).join(' — ')]],
  ]);
  y = Math.max(yL, yR) + 4;

  // synthèse chiffrée
  const cells = [[String(st.photos), st.photos > 1 ? 'photos' : 'photo']];
  if (st.flags) cells.push([String(st.flags), st.flags > 1 ? "points d'attention" : "point d'attention"]);
  if (st.checkTotal) cells.push([`${st.checkDone}/${st.checkTotal}`, 'checklist']);
  if (st.tasksTotal) cells.push([String(st.tasksOpen), st.tasksOpen > 1 ? 'réserves ouvertes' : 'réserve ouverte']);
  const mat = countMat(photos), matKeys = Object.keys(mat);
  const matTotal = matKeys.reduce((s, k) => s + mat[k], 0);
  if (matTotal && S.mat) cells.push([String(matTotal), matTotal > 1 ? 'équipements' : 'équipement']);
  D.rect(M, y, CW, 50, { fill: PANEL });
  const cw = CW / cells.length;
  cells.forEach(([v, l], i) => {
    D.text(v, M + cw * i + 16, y + 24, { size: 17, bold: true, color: NAVY });
    D.text(l, M + cw * i + 16, y + 39, { size: 8.5, color: GREY });
  });
  y += 68;

  /* ---------- note ---------- */
  if (S.note && p.note.trim()) { section('Note'); paragraph(p.note.trim(), M, CW, fsNote + 0.5); y += 4; }

  /* ---------- points d'attention ---------- */
  const flagged = photos.filter(ph => ph.flag);
  if (S.flags && flagged.length) {
    section("Points d'attention", String(flagged.length));
    for (const ph of flagged) {
      const num = photos.indexOf(ph) + 1, lines = D.wrap(ph.note || 'Sans commentaire', CW - 96, 10).slice(0, 3);
      need(14 + lines.length * 14);
      D.rect(M, y - 8, 4, 4 + lines.length * 13.5, { fill: AMBER });
      D.text(`Photo ${num}`, M + 12, y, { size: 10, bold: true, color: DARK });
      if (ph.zone) D.text(D.fit(ph.zone, 80, 8.5), M + 12, y + 12, { size: 8.5, color: GREY });
      lines.forEach((l, i) => D.text(l, M + 96, y + i * 13.5, { size: 10, color: DARK }));
      y += Math.max(lines.length * 13.5, ph.zone ? 26 : 14) + 9;
    }
  }

  /* ---------- checklist ---------- */
  if (S.checklist && p.checklist.length) {
    section('Checklist', `${st.checkDone} sur ${st.checkTotal}`);
    for (const c of p.checklist) {
      const lines = D.wrap(c.text, CW - 22, 10), notes = c.note ? D.wrap(c.note, CW - 22, 9) : [];
      need((lines.length + notes.length) * 13.5 + 6);
      checkbox(M, y, c.done);
      lines.forEach(l => { D.text(l, M + 20, y, { size: 10, color: DARK }); y += 13.5; });
      notes.forEach(l => { D.text(l, M + 20, y, { size: 9, color: GREY }); y += 12.5; });
      y += 5;
    }
  }

  /* ---------- réserves ---------- */
  if (S.tasks && p.tasks.length) {
    const tasks = [...p.tasks].sort((a, b) => a.done - b.done || b.prio - a.prio);
    section('Réserves et actions', st.tasksOpen ? `${st.tasksOpen} ouverte${st.tasksOpen > 1 ? 's' : ''}` : 'toutes levées');
    for (const t of tasks) {
      const lines = D.wrap(t.text, CW - 110, 10);
      need(lines.length * 13.5 + 6);
      checkbox(M, y, t.done);
      lines.forEach((l, i) => D.text(l, M + 20, y + i * 13.5, { size: 10, color: t.done ? GREY : DARK }));
      const prio = PRIOS.find(x => x.key === t.prio)?.name || 'Normale';
      D.text(t.done ? 'Levée' : 'Priorité ' + prio.toLowerCase(), M + CW, y, { size: 9, bold: !t.done && t.prio === 3, color: t.done ? GREEN : t.prio === 3 ? AMBER : GREY, align: 'right' });
      y += lines.length * 13.5 + 5;
    }
  }

  /* ---------- matériel ---------- */
  const extra = p.extraMat.filter(m => m.name);
  if (S.mat && (matKeys.length || extra.length)) {
    section('Matériel relevé');
    const row = async (name, sub, qty, img) => {
      need(32);
      if (img) await D.image(img, M, y - 15, 24, 24, 0.9);
      D.text(D.fit(name, CW - 200, 10.5), M + 34, y, { size: 10.5, color: DARK });
      if (sub) D.text(sub, M + CW - 150, y, { size: 9, color: GREY });
      D.text(qty, M + CW, y + 1, { size: 12.5, bold: true, color: BLUE, align: 'right' });
      y += 14; D.line(M, y, M + CW, y, { color: [232, 236, 243] }); y += 17;
    };
    for (const k of matKeys) {
      const d = Catalog.def(k), im = Catalog.image(k);
      await row(d.name, 'repère ' + d.code, String(mat[k]), im && im.naturalWidth ? fitCanvas(im, 120, 4) : null);
    }
    for (const m of extra) await row(m.name, '', `${String(m.qty).replace('.', ',')} ${m.unit || ''}`.trim(), null);
    y += 2;
  }

  /* ---------- photos ---------- */
  if (S.photos && photos.length) {
    const per = SET.perPage, cols = per === 4 ? 2 : 1, rows = per === 1 ? 1 : 2;
    const top = 52, bottom = D.H - 44, gap = 18;
    const cellW = (CW - (cols - 1) * gap) / cols, cellH = (bottom - top - (rows - 1) * gap) / rows;
    const noteLines = per === 1 ? 12 : per === 2 ? 5 : 4, capH = 30 + noteLines * fsNote * 1.35;
    const maxDim = per === 1 ? 2000 : per === 2 ? 1500 : 1000;
    for (let i = 0; i < photos.length; i++) {
      const ph = photos[i], slot = i % per;
      if (slot === 0) newPage();
      const cx = M + (slot % cols) * (cellW + gap), cy = top + Math.floor(slot / cols) * (cellH + gap);
      const c = await renderAnnotated(ph, maxDim, { icons: S.icons });
      const k = Math.min(cellW / c.width, (cellH - capH) / c.height), w = c.width * k, h = c.height * k, ix = cx + (cellW - w) / 2;
      await D.image(c, ix, cy, w, h);
      D.rect(ix, cy, w, h, { stroke: RULE, lw: 0.6 });
      let ty = cy + h + 15, lx = cx;
      const head = `Photo ${i + 1}`;
      D.text(head, lx, ty, { size: 10.5, bold: true, color: BLUE }); lx += D.tw(head, 10.5, true) + 8;
      if (ph.zone) { const z = D.fit(ph.zone, cellW * 0.4, 9.5, true); D.text(z, lx, ty, { size: 9.5, bold: true, color: DARK }); lx += D.tw(z, 9.5, true) + 8; }
      if (ph.flag) { D.text("Point d'attention", cx + cellW, ty, { size: 8.5, bold: true, color: AMBER, align: 'right' }); }
      const meta = [SET.dateTime ? fmtDate(ph.takenAt || ph.created) : '', SET.address ? ph.address : ''].filter(Boolean).join(' — ');
      if (meta) { ty += 11.5; D.text(D.fit(meta, cellW, 8), cx, ty, { size: 8, color: LIGHT }); }
      ty += fsNote * 1.5;
      const nl = D.wrap(ph.note || '', cellW, fsNote);
      nl.slice(0, noteLines).forEach((l, j) => D.text(j === noteLines - 1 && nl.length > noteLines ? D.fit(l + ' …', cellW, fsNote) : l, cx, ty + j * fsNote * 1.35, { size: fsNote, color: DARK }));
    }
    y = D.H; // la suite repart sur une nouvelle page
  }

  /* ---------- signatures ---------- */
  if (S.sign) {
    need(190);
    section('Signatures');
    const bw = (CW - 24) / 2, bh = 104;
    const box = async (x, who, name, img) => {
      D.text(who, x, y, { size: 9, color: GREY });
      D.rect(x, y + 8, bw, bh, { stroke: RULE, lw: 0.8 });
      if (img) {
        try {
          const im = await loadImage(img), k = Math.min((bw - 16) / im.naturalWidth, (bh - 12) / im.naturalHeight);
          await D.image(toCanvas(im), x + (bw - im.naturalWidth * k) / 2, y + 8 + (bh - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k, 0.9);
        } catch {}
      }
      if (name) D.text(D.fit(name, bw, 10, true), x, y + bh + 24, { size: 10, bold: true, color: DARK });
    };
    await box(M, 'Pour le client', p.sign.clientName || p.contact.name, p.sign.client);
    await box(M + bw + 24, SET.company ? 'Pour ' + SET.company : "Pour l'entreprise", SET.author, p.sign.tech);
    y += bh + 40;
    D.text('Fait le ' + fmtDate(p.sign.date || Date.now(), false) + (p.site ? ' — ' + D.fit(p.site, CW - 120, 9) : ''), M, y, { size: 9, color: GREY });
  }

  /* ---------- pieds de page ---------- */
  const N = D.pageCount, foot = [SET.company, p.name].filter(Boolean).join(' — ');
  for (let i = 0; i < N; i++) {
    D.setPage(i);
    D.text(D.fit(foot, CW - 60, 7.5), M, D.H - 22, { size: 7.5, color: LIGHT });
    D.text(`${i + 1} / ${N}`, D.W - M, D.H - 22, { size: 7.5, color: LIGHT, align: 'right' });
  }
  return D;
}
function toCanvas(im) {
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0);
  return c;
}

export async function makePdf(project, photos) {
  const D = new PdfDoc({ title: `${reportTitle(project)} — ${project.name}`, author: [SET.author, SET.company].filter(Boolean).join(', '), subject: project.client });
  await buildReport(D, { project, photos });
  return D.output();
}
export async function makePreview(project, photos) {
  const D = new CanvasDoc(1.5);
  await buildReport(D, { project, photos });
  return D.pages;
}
