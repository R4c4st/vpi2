/* Rendu des annotations — partagé par l'éditeur, les vignettes et le PDF.
   Types d'éléments : stroke (trait / surligneur), arrow, line, rect, ellipse, cote, sym, text.
   Toutes les tailles sont exprimées en « unités » = 1/1000 du grand côté de la photo,
   pour un rendu identique quelle que soit la résolution. */
import { Catalog } from '../core/catalog.js';
import { SET } from '../core/settings.js';

export const TWO_POINT = ['arrow', 'line', 'rect', 'ellipse', 'cote'];
export const unitOf = (W, H) => Math.max(W, H) / 1000;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const penW = (it, p, u) => it.w * u * (it.pen ? 0.35 + p * 1.3 : 1);

function drawStroke(ctx, it, u) {
  const P = it.pts; if (!P.length) return;
  ctx.strokeStyle = ctx.fillStyle = it.color; ctx.lineCap = ctx.lineJoin = 'round';
  if (it.hl) { // surligneur : large, translucide, un seul tracé pour éviter les surépaisseurs
    ctx.globalAlpha = 0.38; ctx.lineWidth = it.w * u * 4.5; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]);
    for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]);
    if (P.length === 1) ctx.lineTo(P[0][0] + u, P[0][1]);
    ctx.stroke(); return;
  }
  if (P.length === 1) { ctx.beginPath(); ctx.arc(P[0][0], P[0][1], penW(it, P[0][2], u) / 2, 0, 7); ctx.fill(); return; }
  if (!it.pen) {
    ctx.lineWidth = it.w * u; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]);
    for (let i = 1; i < P.length - 1; i++) ctx.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
    ctx.lineTo(P[P.length - 1][0], P[P.length - 1][1]); ctx.stroke(); return;
  }
  for (let i = 1; i < P.length; i++) { // stylet : épaisseur selon la pression
    ctx.lineWidth = penW(it, (P[i - 1][2] + P[i][2]) / 2, u);
    ctx.beginPath(); ctx.moveTo(P[i - 1][0], P[i - 1][1]); ctx.lineTo(P[i][0], P[i][1]); ctx.stroke();
  }
}

function label(ctx, text, cx, cy, fs, color) {
  ctx.font = `800 ${fs}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + fs * 0.8, h = fs * 1.45;
  ctx.fillStyle = '#fff'; rr(ctx, cx - w / 2, cy - h / 2, w, h, h * 0.28); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, fs * 0.09); ctx.stroke();
  ctx.fillStyle = '#10182b'; ctx.fillText(text, cx, cy + fs * 0.04);
}

function drawTwoPoint(ctx, it, u) {
  const [x1, y1] = it.a, [x2, y2] = it.b, lw = it.w * u * 1.2;
  ctx.strokeStyle = ctx.fillStyle = it.color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const ang = Math.atan2(y2 - y1, x2 - x1);
  if (it.type === 'rect') { ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)); }
  else if (it.type === 'ellipse') { ctx.beginPath(); ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, 7); ctx.stroke(); }
  else if (it.type === 'line') { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  else if (it.type === 'arrow') {
    const hl = Math.max(lw * 4.5, 18 * u);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(ang) * hl * 0.6, y2 - Math.sin(ang) * hl * 0.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - hl * Math.cos(ang - 0.45), y2 - hl * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - hl * Math.cos(ang + 0.45), y2 - hl * Math.sin(ang + 0.45)); ctx.closePath(); ctx.fill();
  } else if (it.type === 'cote') { // ligne de cote : traits de rappel + valeur
    const t = Math.max(lw * 3, 12 * u), nx = Math.sin(ang), ny = -Math.cos(ang);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.moveTo(x1 - nx * t, y1 - ny * t); ctx.lineTo(x1 + nx * t, y1 + ny * t);
    ctx.moveTo(x2 - nx * t, y2 - ny * t); ctx.lineTo(x2 + nx * t, y2 + ny * t); ctx.stroke();
    if (it.label) label(ctx, it.label, (x1 + x2) / 2, (y1 + y2) / 2, Math.max(22 * u, lw * 4.5), it.color);
  }
  it._bb = { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
}

function drawSym(ctx, it, u, o) {
  const s = it.s * u, x = it.x - s / 2, y = it.y - s / 2, def = Catalog.def(it.key);
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = s * 0.12; ctx.shadowOffsetY = s * 0.04;
  ctx.fillStyle = 'rgba(255,255,255,.95)'; rr(ctx, x, y, s, s, s * 0.16); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#2b7bff'; ctx.lineWidth = Math.max(1.5, s * 0.035); ctx.stroke();
  const im = Catalog.image(it.key);
  if (im && im.complete && im.naturalWidth) {
    if (def.custom) { ctx.save(); rr(ctx, x + s * 0.07, y + s * 0.07, s * 0.86, s * 0.86, s * 0.1); ctx.clip(); ctx.drawImage(im, x + s * 0.07, y + s * 0.07, s * 0.86, s * 0.86); ctx.restore(); }
    else ctx.drawImage(im, x + s * 0.06, y + s * 0.06, s * 0.88, s * 0.88);
  }
  it._bb = { x, y, w: s, h: s };
  if (o.numbers !== false && it.n) {
    const text = def.code + it.n, fs = Math.max(10 * u, s * 0.27);
    ctx.font = `800 ${fs}px system-ui,sans-serif`;
    const tw = ctx.measureText(text).width + fs * 0.7, th = fs * 1.35, bx = x + s - tw * 0.55, by = y - th * 0.45;
    ctx.fillStyle = '#1d6fe0'; rr(ctx, bx, by, tw, th, th / 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, fs * 0.1); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + tw / 2, by + th / 2 + fs * 0.04);
  }
}

function drawText(ctx, it, u) {
  const fs = it.fs * u, lines = String(it.text).split('\n');
  ctx.font = `700 ${fs}px system-ui,sans-serif`; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  const w = Math.max(...lines.map(l => ctx.measureText(l).width)), lh = fs * 1.22, pad = fs * 0.35, h = lines.length * lh;
  ctx.fillStyle = it.color === '#ffffff' ? 'rgba(0,0,0,.62)' : 'rgba(255,255,255,.9)';
  rr(ctx, it.x - pad, it.y - pad, w + pad * 2, h + pad * 2 - fs * 0.15, fs * 0.3); ctx.fill();
  ctx.fillStyle = it.color; lines.forEach((l, i) => ctx.fillText(l, it.x, it.y + i * lh));
  it._bb = { x: it.x - pad, y: it.y - pad, w: w + pad * 2, h: h + pad * 2 };
}

export function drawItem(ctx, it, u, o = {}) {
  ctx.save();
  if (it.type === 'stroke') drawStroke(ctx, it, u);
  else if (it.type === 'sym') drawSym(ctx, it, u, o);
  else if (it.type === 'text') drawText(ctx, it, u);
  else if (TWO_POINT.includes(it.type)) drawTwoPoint(ctx, it, u);
  ctx.restore();
}

/** o : { skip: élément à ne pas dessiner, icons: false pour masquer le matériel, numbers } */
export function drawItems(ctx, items, W, H, o = {}) {
  const u = unitOf(W, H), opt = { numbers: o.numbers ?? SET.numbers };
  for (const it of items) {
    if (it === o.skip) continue;
    if (o.icons === false && it.type === 'sym') continue;
    drawItem(ctx, it, u, opt);
  }
}

/** Copie des éléments sans les champs de travail (_bb…) — pour l'enregistrement. */
export const cleanItems = items => JSON.parse(JSON.stringify(items, (k, v) => k[0] === '_' ? undefined : v));
