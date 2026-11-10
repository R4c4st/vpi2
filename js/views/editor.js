/* Éditeur photo : dessin au doigt ou au stylet, formes, cotes, matériel, texte, note dictée.
   Fluidité : les annotations validées sont mises en cache (E.snap à l'écran, E.layer pendant
   les zooms) ; seul l'élément en cours de tracé est redessiné à chaque image. */
import { $, $$, esc, icon, uid, clamp, fmtDate, debounce } from '../core/util.js';
import { DB } from '../core/db.js';
import { Nav } from '../core/nav.js';
import { SET, saveSet } from '../core/settings.js';
import { Catalog } from '../core/catalog.js';
import { Dict } from '../core/dictation.js';
import { toast, sheet, promptBox } from '../core/ui.js';
import { normalizeProject, normalizePhoto, photosByZone, saveProject } from '../core/model.js';
import { drawItems, drawItem, cleanItems, unitOf, TWO_POINT } from '../draw/render.js';
import { renderAnnotated, canvasThumb, fileToDataURL } from '../core/images.js';
import { CATS } from '../data/symbols.js';
import { pickZone } from './forms.js';

const COLORS = ['#ff3b30', '#ffcc00', '#2b7bff', '#2fd27a', '#ffffff', '#111111'];
const TOOLS = [['pen', 'Stylo'], ['hl', 'Surligneur'], ['arrow', 'Flèche'], ['shape', 'Formes et cotes'], ['text', 'Texte'], ['sym', 'Matériel'], ['move', 'Sélectionner, déplacer'], ['eraser', 'Gomme']];
const SHAPES = [['rect', 'Cadre'], ['ellipse', 'Ellipse'], ['line', 'Trait'], ['cote', 'Cote']];

let root, cv, ctx, stage, dpr = 1, raf = 0, symFilter = '';
const E = { project: null, photos: [], ph: null, img: null, items: [], undo: [], redo: [], tool: 'pen', shape: 'rect', sym: 'lecteur',
  view: { s: 1, tx: 0, ty: 0 }, fit: 1, sel: null, live: null, act: null, penSeen: false, dirty: false,
  layer: null, layerOK: false, snap: null, snapOK: false, moving: false };
const ptrs = new Map();
const isPhone = () => innerWidth < 700;

export function mount(el) {
  root = el;
  el.innerHTML = `
    <div id="ed-top">
      <button class="ib" data-a="back" aria-label="Retour au dossier">${icon('back')}</button>
      <div class="bar-t"><b id="e-title"></b><div class="mut" id="e-sub"></div></div>
      <button class="ib phone-hide" data-a="prev" aria-label="Photo précédente">${icon('prev')}</button>
      <button class="ib phone-hide" data-a="next" aria-label="Photo suivante">${icon('next')}</button>
      <button class="ib" data-a="undo" aria-label="Annuler">${icon('undo')}</button>
      <button class="ib" data-a="redo" aria-label="Rétablir">${icon('redo')}</button>
      <button class="ib" data-a="flag" id="e-flag" aria-label="Point d'attention">${icon('flag')}</button>
      <button class="ib" data-a="fit" aria-label="Ajuster à l'écran">${icon('fit')}</button>
      <button class="ib phone-only" data-a="panel" aria-label="Note et matériel">${icon('panel')}</button>
    </div>
    <div id="stage"><canvas id="cv"></canvas><div id="selbar"></div><div id="penhint">Stylet détecté : le doigt sert maintenant à zoomer et déplacer</div></div>
    <div id="ed-tools" role="toolbar" aria-label="Outils">
      ${TOOLS.map(([k, name], i) => `${i === 6 ? '<div class="sep"></div>' : ''}<button class="ib" data-tool="${k}" aria-label="${name}" title="${name}">${icon(k === 'shape' ? 'rect' : k === 'move' ? 'hand' : k)}</button>`).join('')}
      <div class="sep"></div>
      <button class="ib" data-a="style" aria-label="Couleur et épaisseur" title="Couleur et épaisseur"><span class="cur-color" id="e-color"></span></button>
    </div>
    <div class="pop" id="pop-shape"><div class="row">${SHAPES.map(([k, name]) => `<button class="btn sm ghost" data-shape="${k}">${icon(k)}${name}</button>`).join('')}</div></div>
    <div class="pop" id="pop-style">
      <div class="row">${COLORS.map(c => `<button class="swatch" data-color="${c}" style="background:${c}" aria-label="Couleur ${c}"></button>`).join('')}</div>
      <div class="wrow"><span class="wdot"><i id="e-wdot"></i></span><input type="range" id="e-width" min="1" max="14" step="1" aria-label="Épaisseur du trait"></div>
    </div>
    <div id="ed-side">
      <div class="stabs"><button data-pane="syms" class="on">Matériel</button><button data-pane="enote">Note</button><button class="ib phone-only" data-a="panel" aria-label="Fermer le panneau">${icon('close')}</button></div>
      <div class="spane on" id="sp-syms">
        <label class="search" style="margin-bottom:8px">${icon('search')}<input id="e-symq" type="search" placeholder="Chercher un équipement" autocomplete="off" aria-label="Chercher un équipement"></label>
        <div id="e-syms"></div>
      </div>
      <div class="spane" id="sp-enote">
        <div class="row" style="margin-bottom:10px"><button class="chip" data-a="zone" id="e-zone"></button></div>
        <textarea class="inp note" id="e-note" rows="5" placeholder="Note sur cette photo : ce qu'il faut poser, prévoir, vérifier…"></textarea>
        <div id="e-dict"></div>
        <p class="hint" id="e-meta" style="margin-top:12px"></p>
      </div>
    </div>
    <input type="file" id="e-icon" accept="image/*" hidden>`;
  cv = $('#cv', el); ctx = cv.getContext('2d'); stage = $('#stage', el);
  E.snap = document.createElement('canvas'); E.layer = document.createElement('canvas');
  Dict.mount($('#e-dict', el), $('#e-note', el));

  el.addEventListener('click', onClick);
  $('#e-width', el).oninput = e => { saveSet({ width: +e.target.value }); syncStyle(); if (E.sel && 'w' in E.sel) { E.sel.w = SET.width; invalidate(); changed(); } };
  $('#e-symq', el).addEventListener('input', debounce(e => { symFilter = e.target.value.trim().toLowerCase(); renderSyms(); }, 100));
  $('#e-note', el).addEventListener('input', () => { E.dirty = true; scheduleSave(); });
  $('#e-icon', el).onchange = addCustomIcon;
  $('#selbar', el).addEventListener('pointerdown', e => e.stopPropagation());
  $('#selbar', el).addEventListener('click', onSelbar);

  cv.addEventListener('pointerdown', onDown);
  cv.addEventListener('pointermove', onMove);
  cv.addEventListener('pointerup', onUp);
  cv.addEventListener('pointercancel', e => { if (E.act && E.act.id === e.pointerId && ['stroke', 'two'].includes(E.act.kind)) cancelAct(); onUp(e); });
  cv.addEventListener('wheel', onWheel, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  new ResizeObserver(() => { if (E.ph) { const wasFit = Math.abs(E.view.s - E.fit) < 1e-6; resize(); if (wasFit) fitView(); } }).observe(stage);
  addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', () => { if (document.hidden && E.ph) saveEditor(false); });
}

export async function show({ projectId, photoId }) {
  E.project = normalizeProject(await DB.get('projects', projectId));
  E.photos = photosByZone(E.project, (await DB.photosOf(projectId)).map(normalizePhoto));
  $('#ed-side', root).classList.remove('open'); sidePane('syms');
  closePops(); symFilter = ''; $('#e-symq', root).value = '';
  if (['move', 'eraser'].includes(E.tool)) E.tool = 'pen';
  await load(photoId);
}
export async function leave() {
  Dict.stop(); closePops();
  await saveEditor(true);
  if (E.img && E.img.close) E.img.close();
  E.img = null; E.ph = null; E.items = []; E.undo = []; E.redo = []; ptrs.clear(); E.act = null; E.live = null;
}
export function onBack() {
  if ($('.pop.on', root)) { closePops(); return true; }
  if (isPhone() && $('#ed-side', root).classList.contains('open')) { $('#ed-side', root).classList.remove('open'); return true; }
  if (E.sel) { E.sel = null; draw(); return true; }
  return false;
}

async function load(photoId) {
  const ph = E.photos.find(p => p.id === photoId) || E.photos[0];
  if (!ph) { Nav.back(); return; }
  if (E.img && E.img.close) E.img.close();
  E.ph = ph; E.items = cleanItems(ph.items || []); E.undo = []; E.redo = []; E.sel = null; E.live = null; E.act = null; E.dirty = false;
  E.img = await createImageBitmap(ph.blob);
  E.layer.width = ph.w; E.layer.height = ph.h; E.layerOK = false;
  const i = E.photos.indexOf(ph);
  $('#e-title', root).textContent = `Photo ${i + 1} sur ${E.photos.length}`;
  $('#e-sub', root).textContent = E.project.name;
  $('[data-a=prev]', root).disabled = i === 0; $('[data-a=next]', root).disabled = i === E.photos.length - 1;
  $('#e-note', root).value = ph.note || '';
  $('#e-meta', root).textContent = [fmtDate(ph.takenAt || ph.created), ph.address].filter(Boolean).join(' — ');
  syncMeta(); syncStyle(); renderSyms(); setTool(E.tool, false);
  requestAnimationFrame(() => { resize(); fitView(); });
}
function syncMeta() {
  $('#e-flag', root).classList.toggle('flagged', !!E.ph.flag);
  $('#e-flag', root).setAttribute('aria-pressed', E.ph.flag ? 'true' : 'false');
  $('#e-zone', root).innerHTML = `${icon('zone', 'sm')}${esc(E.ph.zone || 'Ranger dans une zone')}`;
  $('#e-zone', root).classList.toggle('on', !!E.ph.zone);
}
function syncStyle() {
  $('#e-color', root).style.background = SET.color;
  $$('.swatch', root).forEach(s => s.classList.toggle('on', s.dataset.color === SET.color));
  $('#e-width', root).value = SET.width;
  const d = $('#e-wdot', root); d.style.width = d.style.height = (4 + SET.width * 1.7) + 'px'; d.style.color = SET.color;
  $('[data-a=undo]', root).disabled = !E.undo.length; $('[data-a=redo]', root).disabled = !E.redo.length;
}

/* ================= enregistrement ================= */
const scheduleSave = debounce(() => saveEditor(false), 700);
function changed() { E.dirty = true; syncStyle(); draw(); scheduleSave(); }
async function saveEditor(final) {
  const ph = E.ph; if (!ph) return;
  ph.items = cleanItems(E.items); ph.note = $('#e-note', root).value;
  if (final && E.dirty) ph.thumb = canvasThumb(await renderAnnotated(ph, 720));
  await DB.put('photos', ph);
  if (final && E.dirty) { E.dirty = false; await saveProject(E.project, E.photos); }
}
function pushUndo() { E.undo.push(JSON.stringify(cleanItems(E.items))); if (E.undo.length > 80) E.undo.shift(); E.redo = []; }
function restore(json) { E.items = JSON.parse(json); E.sel = null; E.live = null; invalidate(); changed(); }
function undo() { if (!E.undo.length) return; E.redo.push(JSON.stringify(cleanItems(E.items))); restore(E.undo.pop()); }
function redo() { if (!E.redo.length) return; E.undo.push(JSON.stringify(cleanItems(E.items))); restore(E.redo.pop()); }

/* ================= commandes ================= */
async function onClick(e) {
  const tool = e.target.closest('[data-tool]');
  if (tool) { const k = tool.dataset.tool; const again = E.tool === k; setTool(k); if (k === 'shape') togglePop('pop-shape', tool, again ? undefined : true); return; }
  const shape = e.target.closest('[data-shape]');
  if (shape) { E.shape = shape.dataset.shape; closePops(); setTool('shape'); return; }
  const color = e.target.closest('[data-color]');
  if (color) { saveSet({ color: color.dataset.color }); syncStyle(); if (E.sel && 'color' in E.sel) { pushUndo(); E.sel.color = SET.color; invalidate(); changed(); } return; }
  const pane = e.target.closest('.stabs [data-pane]'); if (pane) return sidePane(pane.dataset.pane);
  const sym = e.target.closest('[data-sym]');
  if (sym) {
    E.sym = sym.dataset.sym; setTool('sym', false); renderSyms();
    if (isPhone()) $('#ed-side', root).classList.remove('open');
    toast('Touche la photo pour poser : ' + Catalog.def(E.sym).name, { ms: 1700 }); return;
  }
  const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
  if (a === 'back') Nav.back();
  else if (a === 'undo') undo();
  else if (a === 'redo') redo();
  else if (a === 'fit') fitView();
  else if (a === 'prev' || a === 'next') { const i = E.photos.indexOf(E.ph) + (a === 'next' ? 1 : -1); if (E.photos[i]) { Dict.stop(); await saveEditor(true); await load(E.photos[i].id); } }
  else if (a === 'flag') { E.ph.flag = !E.ph.flag; E.dirty = true; syncMeta(); scheduleSave(); toast(E.ph.flag ? 'Point d’attention : remontera en tête du rapport' : 'Point d’attention retiré', { ms: 2000 }); }
  else if (a === 'panel') { const s = $('#ed-side', root); s.classList.toggle('open'); if (!s.classList.contains('open')) Dict.stop(); closePops(); }
  else if (a === 'style') togglePop('pop-style', e.target.closest('[data-a]'));
  else if (a === 'zone') { const z = await pickZone(E.project, E.ph.zone); if (z === null) return; E.ph.zone = z; E.dirty = true; syncMeta(); scheduleSave(); }
  else if (a === 'sym-add') $('#e-icon', root).click();
}
function onKey(e) {
  if (!E.ph || !root.classList.contains('on') || document.querySelector('.ov') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); }
  else if ((k === 'delete' || k === 'backspace') && E.sel) { e.preventDefault(); pushUndo(); E.items = E.items.filter(x => x !== E.sel); E.sel = null; invalidate(); changed(); }
  else if (k === 'escape') { E.sel = null; closePops(); draw(); }
}
function setTool(t, autoPanel = true) {
  E.tool = t; if (t !== 'move') E.sel = null;
  $$('#ed-tools [data-tool]', root).forEach(b => { b.classList.toggle('on', b.dataset.tool === t); b.setAttribute('aria-pressed', b.dataset.tool === t); });
  $('#ed-tools [data-tool=shape]', root).innerHTML = icon(E.shape);
  if (t !== 'shape') closePops();
  if (isPhone()) { const s = $('#ed-side', root); if (t === 'sym' && autoPanel) { s.classList.add('open'); sidePane('syms'); } else if (t !== 'sym') s.classList.remove('open'); }
  else if (t === 'sym') sidePane('syms');
  draw();
}
function togglePop(id, anchor, force) {
  const p = $('#' + id, root), on = force ?? !p.classList.contains('on');
  closePops();
  if (!on) return;
  if (anchor && !isPhone()) { const r = anchor.getBoundingClientRect(), vr = root.getBoundingClientRect(); p.style.setProperty('--pop-y', clamp(r.top - vr.top - 10, 60, vr.height - 180) + 'px'); }
  p.classList.add('on');
}
function closePops() { $$('.pop', root).forEach(p => p.classList.remove('on')); }
function sidePane(p) {
  $$('.stabs [data-pane]', root).forEach(b => b.classList.toggle('on', b.dataset.pane === p));
  $$('.spane', root).forEach(x => x.classList.toggle('on', x.id === 'sp-' + p));
  if (p !== 'enote') Dict.stop();
}

/* ================= catalogue matériel ================= */
function renderSyms() {
  const all = Catalog.all(), box = $('#e-syms', root);
  const cell = d => `<button class="sym ${d.key === E.sym ? 'on' : ''}" data-sym="${esc(d.key)}"><img src="${Catalog.url(d)}" alt="">${esc(d.name)}</button>`;
  if (symFilter) {
    const list = all.filter(d => (d.name + ' ' + d.code).toLowerCase().includes(symFilter));
    box.innerHTML = list.length ? `<div class="syms">${list.map(cell).join('')}</div>` : '<p class="mut small">Aucun équipement à ce nom. Tu peux en ajouter un depuis une photo du produit, dans « Mes icônes ».</p>';
    return;
  }
  const recent = SET.recentSyms.map(k => all.find(d => d.key === k)).filter(Boolean).slice(0, 4);
  box.innerHTML = (recent.length >= 2 ? `<div class="symcat">Utilisés récemment</div><div class="syms">${recent.map(cell).join('')}</div>` : '')
    + CATS.map(c => {
      const list = all.filter(d => d.cat === c.key);
      const add = c.key === 'perso' ? `<button class="sym" data-a="sym-add"><span class="addbox">${icon('plus')}</span>Depuis une photo</button>` : '';
      return list.length || add ? `<div class="symcat">${esc(c.name)}</div><div class="syms">${list.map(cell).join('')}${add}</div>` : '';
    }).join('');
}
async function addCustomIcon(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let img; try { img = await fileToDataURL(f, { max: 256, square: true }); } catch { return toast('Image illisible'); }
  sheet(`<h2>Nouvelle icône</h2><div class="row" style="margin-bottom:14px"><img src="${img}" alt="" style="width:84px;height:84px;border-radius:14px"><p class="mut small grow">L’icône reprend le carré central de la photo. Cadre le produit bien au milieu, sur fond uni si possible.</p></div>
    <div class="field"><label for="ci-n">Nom de l’équipement</label><input class="inp" id="ci-n" placeholder="ex. Caméra fisheye" autocomplete="off"></div>
    <div class="field"><label for="ci-c">Repère sur la photo</label><input class="inp" id="ci-c" maxlength="4" placeholder="ex. CF" autocomplete="off"><span class="hint">2 à 4 lettres. Les équipements seront numérotés CF1, CF2…</span></div>
    <div class="foot"><button class="btn" data-x>Annuler</button><button class="btn primary" data-ok>Ajouter l’icône</button></div>`, (m, close) => {
    $('[data-x]', m).onclick = close;
    $('[data-ok]', m).onclick = async () => {
      const name = $('#ci-n', m).value.trim(), code = $('#ci-c', m).value.trim().toUpperCase();
      if (!name || !code) return toast('Renseigne le nom et le repère');
      const id = 'c_' + uid(); await Catalog.addCustom({ id, name, code, img });
      E.sym = id; renderSyms(); setTool('sym', false); close(); toast('Icône ajoutée à « Mes icônes »');
    };
  }, { cls: 'small' });
}
function nextNum(key) {
  let m = 0;
  for (const ph of E.photos) for (const it of (ph === E.ph ? E.items : ph.items || [])) if (it.type === 'sym' && it.key === key) m = Math.max(m, it.n || 0);
  return m + 1;
}

/* ================= vue et rendu ================= */
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  const r = stage.getBoundingClientRect();
  cv.width = E.snap.width = Math.max(1, Math.round(r.width * dpr));
  cv.height = E.snap.height = Math.max(1, Math.round(r.height * dpr));
  E.snapOK = false; draw();
}
function fitView() {
  if (!E.ph) return;
  const r = stage.getBoundingClientRect(), s = Math.min(r.width / E.ph.w, r.height / E.ph.h) * 0.97;
  E.fit = s; E.view = { s, tx: (r.width - E.ph.w * s) / 2, ty: (r.height - E.ph.h * s) / 2 };
  E.snapOK = false; draw();
}
/** Les caches ne sont plus à jour (élément modifié, supprimé, annulation…). */
function invalidate() { E.snapOK = false; E.layerOK = false; }
function draw() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); }
const viewTf = c => { const v = E.view; c.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * v.tx, dpr * v.ty); };
function paint() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  if (!E.img || !E.ph) return;
  const W = E.ph.w, H = E.ph.h, u = unitOf(W, H);
  if (E.moving) { // zoom ou déplacement : image pré-rendue, étirée
    if (!E.layerOK) { const l = E.layer.getContext('2d'); l.setTransform(1, 0, 0, 1, 0, 0); l.drawImage(E.img, 0, 0, W, H); drawItems(l, E.items, W, H, { skip: E.live }); E.layerOK = true; }
    viewTf(ctx); ctx.drawImage(E.layer, 0, 0);
  } else { // au repos : rendu net à la résolution de l'écran, mémorisé
    if (!E.snapOK) {
      const s = E.snap.getContext('2d'); s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, E.snap.width, E.snap.height);
      viewTf(s); s.imageSmoothingQuality = 'high'; s.drawImage(E.img, 0, 0, W, H); drawItems(s, E.items, W, H, { skip: E.live });
      E.snapOK = true;
    }
    ctx.drawImage(E.snap, 0, 0); viewTf(ctx);
  }
  if (E.live) drawItem(ctx, E.live, u, { numbers: SET.numbers });
  if (E.sel && E.tool === 'move') {
    const b = bbox(E.sel), pad = 7 / E.view.s;
    ctx.strokeStyle = '#5c9bff'; ctx.lineWidth = 2 / E.view.s; ctx.setLineDash([7 / E.view.s, 5 / E.view.s]);
    ctx.strokeRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2); ctx.setLineDash([]);
    if (TWO_POINT.includes(E.sel.type)) for (const p of [E.sel.a, E.sel.b]) {
      ctx.beginPath(); ctx.arc(p[0], p[1], 9 / E.view.s, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#2f7bff'; ctx.lineWidth = 3 / E.view.s; ctx.stroke();
    }
  }
  updSelbar();
}
/** Ajoute un élément terminé aux caches sans tout redessiner. */
function commitToCaches(it) {
  const u = unitOf(E.ph.w, E.ph.h);
  if (E.snapOK) { const s = E.snap.getContext('2d'); viewTf(s); drawItem(s, it, u, { numbers: SET.numbers }); }
  if (E.layerOK) { const l = E.layer.getContext('2d'); l.setTransform(1, 0, 0, 1, 0, 0); drawItem(l, it, u, { numbers: SET.numbers }); }
}
const toImg = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - E.view.tx) / E.view.s, (e.clientY - r.top - E.view.ty) / E.view.s]; };
const toScr = (x, y) => [x * E.view.s + E.view.tx, y * E.view.s + E.view.ty];
function setMoving(on) { if (E.moving === on) return; E.moving = on; if (!on) E.snapOK = false; draw(); }
const stopWheel = debounce(() => { if (!E.act) setMoving(false); }, 160);

/* ================= sélection ================= */
function bbox(it) {
  if (it.type === 'stroke') {
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
    for (const p of it.pts) { x1 = Math.min(x1, p[0]); y1 = Math.min(y1, p[1]); x2 = Math.max(x2, p[0]); y2 = Math.max(y2, p[1]); }
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  if (TWO_POINT.includes(it.type)) return { x: Math.min(it.a[0], it.b[0]), y: Math.min(it.a[1], it.b[1]), w: Math.abs(it.b[0] - it.a[0]), h: Math.abs(it.b[1] - it.a[1]) };
  return it._bb || { x: it.x, y: it.y, w: 0, h: 0 };
}
function distSeg(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? clamp(((px - a[0]) * dx + (py - a[1]) * dy) / l, 0, 1) : 0;
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}
function hit(x, y, onlyBoxes = false) {
  const tol = 14 / E.view.s, u = unitOf(E.ph.w, E.ph.h);
  for (let i = E.items.length - 1; i >= 0; i--) {
    const it = E.items[i], lim = tol + (it.w || 0) * u * (it.hl ? 2.2 : 0.6);
    if (it.type === 'sym' || it.type === 'text') { const b = it._bb || bbox(it); if (x >= b.x - tol && x <= b.x + b.w + tol && y >= b.y - tol && y <= b.y + b.h + tol) return it; continue; }
    if (onlyBoxes) continue;
    if (it.type === 'stroke') {
      const P = it.pts;
      if (P.length === 1 && Math.hypot(x - P[0][0], y - P[0][1]) < lim) return it;
      for (let k = 1; k < P.length; k++) if (distSeg(x, y, P[k - 1], P[k]) < lim) return it;
    } else if (it.type === 'rect') {
      const b = bbox(it), c = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];
      for (let k = 0; k < 4; k++) if (distSeg(x, y, c[k], c[(k + 1) % 4]) < lim) return it;
    } else if (it.type === 'ellipse') {
      const b = bbox(it), rx = b.w / 2 || 1, ry = b.h / 2 || 1, d = Math.hypot((x - b.x - rx) / rx, (y - b.y - ry) / ry);
      if (Math.abs(d - 1) * Math.min(rx, ry) < lim) return it;
    } else if (distSeg(x, y, it.a, it.b) < lim) return it;
  }
  return null;
}
function updSelbar() {
  const sb = $('#selbar', root), it = E.sel;
  if (!it || E.tool !== 'move' || E.act) { sb.style.display = 'none'; return; }
  const b = bbox(it), [sx, sy] = toScr(b.x + b.w / 2, b.y), r = stage.getBoundingClientRect();
  const btn = (a, ic, label) => `<button class="ib" data-s="${a}" aria-label="${label}">${ic}</button>`;
  const html = (it.type !== 'cote' ? btn('minus', icon('minus'), 'Réduire') + btn('plus', icon('plus'), 'Agrandir') : '')
    + (it.type === 'text' || it.type === 'cote' ? btn('edit', icon('edit'), 'Modifier le texte') : '')
    + (it.type === 'sym' ? btn('num', '#', 'Changer le numéro') : '')
    + btn('dup', icon('copy'), 'Dupliquer') + btn('del', icon('trash'), 'Supprimer');
  if (sb.dataset.html !== html) { sb.innerHTML = html; sb.dataset.html = html; }
  sb.style.display = 'flex';
  sb.style.left = clamp(sx, 120, Math.max(120, r.width - 120)) + 'px';
  sb.style.top = Math.max(58, sy - 16) + 'px';
}
async function onSelbar(e) {
  const a = e.target.closest('[data-s]')?.dataset.s, it = E.sel; if (!a || !it) return;
  if (a === 'del') { pushUndo(); E.items = E.items.filter(x => x !== it); E.sel = null; }
  else if (a === 'plus' || a === 'minus') {
    pushUndo(); const k = a === 'plus' ? 1.2 : 1 / 1.2;
    if (it.type === 'sym') { it.s = clamp(it.s * k, 25, 400); saveSet({ symSize: Math.round(it.s) }); }
    else if (it.type === 'text') it.fs = clamp(it.fs * k, 12, 300);
    else it.w = clamp(Math.round(it.w * k * 10) / 10 + (a === 'plus' ? 0.5 : -0.5), 1, 30);
  } else if (a === 'dup') {
    pushUndo(); const c = cleanItems([it])[0], d = 34 * unitOf(E.ph.w, E.ph.h);
    if (c.type === 'stroke') c.pts.forEach(p => { p[0] += d; p[1] += d; });
    else if (TWO_POINT.includes(c.type)) { c.a[0] += d; c.a[1] += d; c.b[0] += d; c.b[1] += d; }
    else { c.x += d; c.y += d; }
    if (c.type === 'sym') c.n = nextNum(c.key);
    E.items.push(c); E.sel = c;
  } else if (a === 'edit') {
    if (it.type === 'cote') { const v = await promptBox({ title: 'Valeur de la cote', value: it.label || '', placeholder: 'ex. 2,40 m' }); if (v === null) return; pushUndo(); it.label = v; }
    else { const v = await textBox(it.text); if (v === null) return; pushUndo(); if (v) it.text = v; else { E.items = E.items.filter(x => x !== it); E.sel = null; } }
  } else if (a === 'num') {
    const v = await promptBox({ title: `Numéro du repère ${Catalog.def(it.key).code}`, value: String(it.n || 1), type: 'number' });
    if (v === null || !(+v > 0)) return; pushUndo(); it.n = Math.round(+v);
  }
  invalidate(); changed();
}
function textBox(init) {
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    sheet(`<h2>Texte sur la photo</h2><textarea class="inp note" id="tb-t" rows="3">${esc(init)}</textarea><div id="tb-d"></div>
      <div class="foot"><button class="btn" data-x>Annuler</button><button class="btn primary" data-ok>${icon('check')}Valider</button></div>`, (m, close, layer) => {
      layer.onClose = () => fin(null);
      const ta = $('#tb-t', m); Dict.mount($('#tb-d', m), ta, { clear: false }); setTimeout(() => ta.focus(), 40);
      $('[data-x]', m).onclick = close;
      $('[data-ok]', m).onclick = () => { fin(ta.value.trim()); close(); };
    }, { cls: 'small' });
  });
}

/* ================= pointeurs : le stylet dessine, les doigts zooment ================= */
const canDraw = e => e.pointerType !== 'touch' || !E.penSeen || SET.fingerDraw;
const pt = e => { const [x, y] = toImg(e); return [Math.round(x * 10) / 10, Math.round(y * 10) / 10, e.pointerType === 'pen' ? +(e.pressure || 0.5).toFixed(2) : 0.5]; };

function onDown(e) {
  if (!E.ph) return;
  e.preventDefault(); closePops();
  try { cv.setPointerCapture(e.pointerId); } catch {}
  if (e.pointerType === 'pen' && !E.penSeen) { E.penSeen = true; if (!SET.fingerDraw) { const h = $('#penhint', root); h.style.display = 'block'; setTimeout(() => { h.style.display = 'none'; }, 3400); } }
  if (e.pointerType === 'touch' && E.act && E.act.ptype === 'pen') return; // paume posée pendant qu'on écrit
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
  if (e.pointerType === 'pen' && E.act && E.act.ptype === 'touch') { E.act = null; setMoving(false); } // le stylet reprend la main
  const touches = [...ptrs.entries()].filter(([, p]) => p.type === 'touch');
  if (e.pointerType === 'touch' && touches.length >= 2) { cancelAct(); startPinch(touches); return; }
  if (E.act) return;
  if ((e.pointerType === 'mouse' && e.button !== 0) || !canDraw(e)) startPan(e);
  else startTool(e.pointerType === 'pen' && (e.buttons & 32 || e.button === 5) ? 'eraser' : E.tool, e);
  if (E.act) E.act.ptype = e.pointerType;
}
function startTool(tool, e) {
  const [x, y] = toImg(e), id = e.pointerId;
  if (tool === 'pen' || tool === 'hl') {
    pushUndo();
    const it = { type: 'stroke', color: SET.color, w: SET.width, pen: e.pointerType === 'pen' && tool === 'pen', pts: [pt(e)] };
    if (tool === 'hl') it.hl = true;
    E.items.push(it); E.live = it; E.act = { kind: 'stroke', id, it };
  } else if (tool === 'arrow' || tool === 'shape') {
    pushUndo();
    const it = { type: tool === 'arrow' ? 'arrow' : E.shape, color: SET.color, w: SET.width, a: [x, y], b: [x, y] };
    E.items.push(it); E.live = it; E.act = { kind: 'two', id, it };
  } else if (tool === 'sym') {
    const ex = hit(x, y, true);
    pushUndo();
    if (ex && ex.type === 'sym') { E.live = ex; E.snapOK = false; E.act = { kind: 'drag', id, it: ex, x, y }; }
    else {
      const it = { type: 'sym', key: E.sym, x, y, s: SET.symSize, n: nextNum(E.sym) };
      E.items.push(it); E.live = it; E.act = { kind: 'drag', id, it, x, y, isNew: true };
      saveSet({ recentSyms: [E.sym, ...SET.recentSyms.filter(k => k !== E.sym)].slice(0, 6) });
    }
  } else if (tool === 'text') {
    const ex = hit(x, y, true);
    E.act = { kind: 'tap', id, p: [x, y], it: ex && ex.type === 'text' ? ex : null };
  } else if (tool === 'move') {
    if (E.sel && TWO_POINT.includes(E.sel.type)) {
      const tol = 22 / E.view.s, which = Math.hypot(x - E.sel.a[0], y - E.sel.a[1]) < tol ? 'a' : Math.hypot(x - E.sel.b[0], y - E.sel.b[1]) < tol ? 'b' : null;
      if (which) { pushUndo(); E.live = E.sel; E.snapOK = false; E.act = { kind: 'handle', id, it: E.sel, which }; draw(); return; }
    }
    const it = hit(x, y); E.sel = it;
    if (it) { pushUndo(); E.live = it; E.snapOK = false; E.act = { kind: 'drag', id, it, x, y }; }
    else startPan(e);
  } else if (tool === 'eraser') { pushUndo(); E.act = { kind: 'erase', id, did: false }; eraseAt(x, y); }
  draw();
}
function onMove(e) {
  const p = ptrs.get(e.pointerId); if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  const a = E.act; if (!a) return;
  if (a.kind === 'pinch') return movePinch();
  if (a.id !== e.pointerId) return;
  if (a.kind === 'pan') { E.view.tx = a.tx + e.clientX - a.x; E.view.ty = a.ty + e.clientY - a.y; draw(); return; }
  if (a.kind === 'stroke') {
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ev of (evs.length ? evs : [e])) {
      const q = pt(ev), last = a.it.pts[a.it.pts.length - 1];
      if (Math.hypot(q[0] - last[0], q[1] - last[1]) * E.view.s >= 1.2) a.it.pts.push(q);
    }
    draw(); return;
  }
  const [x, y] = toImg(e);
  if (a.kind === 'two') { a.it.b = [x, y]; draw(); }
  else if (a.kind === 'handle') { a.it[a.which] = [x, y]; a.moved = true; draw(); }
  else if (a.kind === 'drag') {
    const dx = x - a.x, dy = y - a.y; a.x = x; a.y = y; a.moved = a.moved || Math.hypot(dx, dy) * E.view.s > 0.5;
    const it = a.it;
    if (it.type === 'stroke') it.pts.forEach(q => { q[0] += dx; q[1] += dy; });
    else if (TWO_POINT.includes(it.type)) { it.a[0] += dx; it.a[1] += dy; it.b[0] += dx; it.b[1] += dy; }
    else { it.x += dx; it.y += dy; }
    draw();
  } else if (a.kind === 'erase') eraseAt(x, y);
}
async function onUp(e) {
  ptrs.delete(e.pointerId);
  const a = E.act; if (!a) return;
  if (a.kind === 'pinch') { if ([...ptrs.values()].filter(p => p.type === 'touch').length < 2) { E.act = null; setMoving(false); } return; }
  if (a.id !== e.pointerId) return;
  E.act = null;
  if (a.kind === 'pan') { setMoving(false); updSelbar(); return; }
  if (a.kind === 'stroke') { E.live = null; commitToCaches(a.it); changed(); }
  else if (a.kind === 'two') {
    E.live = null;
    if (Math.hypot(a.it.b[0] - a.it.a[0], a.it.b[1] - a.it.a[1]) * E.view.s < 8) { E.items = E.items.filter(i => i !== a.it); E.undo.pop(); draw(); return; }
    if (a.it.type === 'cote') {
      commitToCaches(a.it); draw();
      const v = await promptBox({ title: 'Valeur de la cote', placeholder: 'ex. 2,40 m', hint: 'Laisse vide pour une cote sans valeur.' });
      if (v === null) { E.items = E.items.filter(i => i !== a.it); E.undo.pop(); invalidate(); draw(); return; }
      a.it.label = v; invalidate(); changed(); return;
    }
    commitToCaches(a.it); changed();
  } else if (a.kind === 'drag' || a.kind === 'handle') {
    E.live = null; invalidate();
    if (a.moved || a.isNew) changed(); else { E.undo.pop(); draw(); }
  } else if (a.kind === 'erase') { if (a.did) changed(); else E.undo.pop(); }
  else if (a.kind === 'tap') {
    const v = await textBox(a.it ? a.it.text : ''); if (v === null) return;
    pushUndo();
    if (a.it) { if (v) a.it.text = v; else E.items = E.items.filter(i => i !== a.it); }
    else if (v) E.items.push({ type: 'text', x: a.p[0], y: a.p[1], text: v, color: SET.color, fs: 34 });
    else { E.undo.pop(); return; }
    invalidate(); changed();
  }
}
function eraseAt(x, y) { const it = hit(x, y); if (it) { E.items = E.items.filter(i => i !== it); if (E.sel === it) E.sel = null; E.act.did = true; invalidate(); draw(); } }
function cancelAct() {
  const a = E.act; if (!a) return;
  if (a.kind === 'stroke' || a.kind === 'two' || (a.kind === 'drag' && a.isNew)) { E.items = E.items.filter(i => i !== a.it); E.undo.pop(); }
  else if (a.kind === 'drag' || a.kind === 'handle' || a.kind === 'erase') { const prev = E.undo.pop(); if (a.moved || a.did) { E.items = JSON.parse(prev); E.sel = null; } }
  E.act = null; E.live = null; invalidate(); draw();
}
function startPan(e) { E.act = { kind: 'pan', id: e.pointerId, x: e.clientX, y: e.clientY, tx: E.view.tx, ty: E.view.ty }; setMoving(true); }
function startPinch(t) {
  const two = t.slice(-2), [a, b] = two.map(([, p]) => p), r = cv.getBoundingClientRect();
  E.act = { kind: 'pinch', ptype: 'touch', ids: two.map(([id]) => id), d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, c0: [(a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top], v0: { ...E.view } };
  setMoving(true);
}
function movePinch() {
  const a = E.act, P = a.ids.map(id => ptrs.get(id)); if (P.some(p => !p)) return;
  const r = cv.getBoundingClientRect(), d = Math.hypot(P[0].x - P[1].x, P[0].y - P[1].y);
  const c = [(P[0].x + P[1].x) / 2 - r.left, (P[0].y + P[1].y) / 2 - r.top];
  const s = clamp(a.v0.s * d / a.d0, E.fit * 0.5, E.fit * 12);
  const ix = (a.c0[0] - a.v0.tx) / a.v0.s, iy = (a.c0[1] - a.v0.ty) / a.v0.s;
  E.view = { s, tx: c[0] - ix * s, ty: c[1] - iy * s }; draw();
}
function onWheel(e) {
  e.preventDefault(); if (!E.ph) return;
  const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, v = E.view;
  const s = clamp(v.s * Math.exp(-e.deltaY * 0.0015), E.fit * 0.5, E.fit * 12);
  const ix = (sx - v.tx) / v.s, iy = (sy - v.ty) / v.s;
  E.view = { s, tx: sx - ix * s, ty: sy - iy * s };
  setMoving(true); draw(); stopWheel();
}
