/* Dossier : photos par zone, notes et mémos, suivi (checklist, réserves), matériel, rapport */
import { $, $$, esc, icon, plural, uid, fmtDate, fmtDur, debounce, today, safeName, shareOrDownload, download, copyText } from '../core/util.js';
import { DB } from '../core/db.js';
import { Nav } from '../core/nav.js';
import { SET, saveSet } from '../core/settings.js';
import { Catalog } from '../core/catalog.js';
import { Dict } from '../core/dictation.js';
import { Recorder, getAddress } from '../core/media.js';
import { fileToPhoto } from '../core/images.js';
import { toast, busy, sheet, menu, confirmBox, promptBox, switchHtml } from '../core/ui.js';
import { normalizeProject, normalizePhoto, saveProject, projectStats, photosByZone, countMat, checklistFrom, typeOf, reportTitle, SECTIONS } from '../core/model.js';
import { CHECKLISTS, PRIOS, STATUS, UNITS } from '../data/templates.js';
import { projectForm, pickZone, signPad } from './forms.js';
import { makePdf, makePreview } from '../export/report.js';
import { exportSnap, exportPhotosZip, materialCsv, materialText } from '../export/exports.js';

let root, P = null, PH = [], AU = [], tab = 'photos', zoneFilter = null, selMode = false;
const selected = new Set();
const player = new Audio(); let playing = null, recTimer = null;
const wide = () => matchMedia('(min-width:900px)').matches;
const ordered = () => photosByZone(P, PH);
const save = () => saveProject(P, PH).then(renderTabs);

const saveNote = debounce(async () => { if (P) { P.note = $('#p-note', root).value; await saveProject(P); } }, 500);

const TABS = [['photos', 'Photos'], ['notes', 'Notes'], ['suivi', 'Suivi'], ['mat', 'Matériel'], ['rapport', 'Rapport']];

export function mount(el) {
  root = el;
  el.innerHTML = `
    <header class="bar">
      <button class="ib" data-a="back" aria-label="Retour aux dossiers">${icon('back')}</button>
      <div class="bar-t"><h1 id="p-title"></h1><div class="mut" id="p-sub"></div></div>
      <button class="ib" data-a="pmenu" aria-label="Actions du dossier">${icon('more')}</button>
    </header>
    <nav class="tabs" id="p-tabs" aria-label="Sections du dossier"></nav>
    <div class="psplit">
      <section class="pane" data-pane="photos">
        <div class="ph-actions" id="p-actions"></div>
        <div class="chips" id="p-zones"></div>
        <div id="p-grid"></div>
      </section>
      <div class="pside">
        <section class="pane" data-pane="notes">
          <div class="card"><h3>${icon('note')}Note du dossier</h3>
            <textarea class="inp note" id="p-note" rows="6" placeholder="Contexte, accès, consignes, remarques générales…"></textarea><div id="p-dict"></div></div>
          <div class="card"><h3>${icon('mic')}Mémos vocaux<span class="sp" id="p-memocount"></span></h3>
            <div id="p-memos"></div>
            <button class="btn block" id="p-rec" style="margin-top:10px">${icon('mic')}<span>Enregistrer un mémo</span></button>
            <p class="hint" style="margin-top:8px">Les mémos s’enregistrent sans réseau, contrairement à la dictée.</p></div>
        </section>
        <section class="pane" data-pane="suivi" id="p-suivi"></section>
        <section class="pane" data-pane="mat" id="p-mat"></section>
        <section class="pane" data-pane="rapport" id="p-rapport"></section>
      </div>
    </div>
    <input type="file" id="p-cam" accept="image/*" capture="environment" hidden>
    <input type="file" id="p-gal" accept="image/*" multiple hidden>`;

  Dict.mount($('#p-dict', el), $('#p-note', el));
  $('#p-note', el).addEventListener('input', saveNote);
  $('#p-cam', el).onchange = e => addPhotos(e.target.files, SET.openEditor);
  $('#p-gal', el).onchange = e => addPhotos(e.target.files, false);
  $('#p-rec', el).onclick = toggleRecord;
  player.onended = () => { playing = null; renderMemos(); };
  matchMedia('(min-width:900px)').addEventListener('change', () => { if (P) setTab(tab); });

  el.addEventListener('click', onClick);
  el.addEventListener('change', onChange);
  el.addEventListener('submit', e => { e.preventDefault(); const b = $('button[data-a]', e.target); if (b) b.click(); }); // Entrée dans un champ = bouton Ajouter
}

export async function show({ id, tab: t } = {}) {
  if (id && (!P || P.id !== id)) { P = null; zoneFilter = null; tab = 'photos'; exitSelect(); }
  const pid = id || (P && P.id);
  P = normalizeProject(await DB.get('projects', pid));
  PH = (await DB.photosOf(pid)).map(normalizePhoto);
  AU = await DB.audioOf(pid);
  if (zoneFilter && !P.zones.includes(zoneFilter)) zoneFilter = null;
  $('#p-note', root).value = P.note;
  renderHead(); renderPhotos(); renderMemos(); renderSuivi(); renderMat(); renderRapport();
  setTab(t || tab);
}
export async function leave() { await saveNote.flush(); Dict.stop(); stopPlayer(); if (Recorder.active) { Recorder.cancel(); clearInterval(recTimer); resetRecBtn(); } }
export function onBack() { if (selMode) { exitSelect(); renderPhotos(); return true; } return false; }

/* ================= en-tête et onglets ================= */
function renderHead() {
  $('#p-title', root).textContent = P.name;
  $('#p-sub', root).textContent = [typeOf(P).short, P.client, P.ref].filter(Boolean).join(' — ');
}
function renderTabs() {
  const st = projectStats(P, PH);
  const count = { photos: st.photos || '', suivi: st.tasksOpen + st.flags || '', notes: AU.length || '' };
  $('#p-tabs', root).innerHTML = TABS.map(([k, name]) => `<button data-tab="${k}" class="${shownTab() === k ? 'on' : ''}" ${shownTab() === k ? 'aria-current="page"' : ''}>${name}${count[k] ? `<span class="count num ${k === 'suivi' ? 'warn' : ''}">${count[k]}</span>` : ''}</button>`).join('');
}
const shownTab = () => (wide() && tab === 'photos') ? 'notes' : tab;
function setTab(t) {
  tab = t; Dict.stop();
  const s = shownTab();
  $$('.pane', root).forEach(p => p.classList.toggle('on', p.dataset.pane === s));
  renderTabs();
  const on = $('#p-tabs .on', root); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/* ================= clics ================= */
async function onClick(e) {
  const t = e.target.closest('[data-tab]'); if (t) return setTab(t.dataset.tab);
  const a = e.target.closest('[data-a]');
  if (!a) return;
  const id = a.dataset.id, act = a.dataset.a;
  const actions = {
    back: () => Nav.back(),
    pmenu: projectMenu,
    cam: () => $('#p-cam', root).click(),
    gal: () => $('#p-gal', root).click(),
    select: () => { selMode = true; selected.clear(); renderPhotos(); },
    'sel-cancel': () => { exitSelect(); renderPhotos(); },
    'sel-zone': selZone, 'sel-flag': selFlag, 'sel-del': selDelete,
    zone: () => { zoneFilter = a.dataset.z === '' ? null : a.dataset.z; renderPhotos(); },
    'zone-add': addZone,
    'zone-menu': () => zoneMenu(a.dataset.z),
    photo: () => openPhoto(id),
    'photo-menu': () => photoMenu(id),
    'memo-play': () => playMemo(id), 'memo-menu': () => memoMenu(id),
    'check-menu': checklistMenu, 'check-item': () => checkItemMenu(id), 'check-add': addCheckItem,
    'task-add': addTask, 'task-item': () => taskMenu(id),
    'mat-add': addMat, 'mat-del': () => delMat(id), 'mat-copy': copyMat, 'mat-csv': csvMat,
    'sign-client': () => sign('client'), 'sign-tech': () => sign('tech'), 'sign-clear': clearSigns,
    preview, 'pdf-share': () => pdf(true), 'pdf-save': () => pdf(false), zip: zipPhotos, snap: snapProject,
    perpage: () => { saveSet({ perPage: +a.dataset.v }); renderRapport(); },
    status: async () => { P.status = a.dataset.v; await save(); renderRapport(); toast('Dossier ' + STATUS.find(s => s.key === P.status).name.toLowerCase()); },
  };
  if (actions[act]) await actions[act]();
}
async function onChange(e) {
  const t = e.target;
  if (t.matches('[data-check]')) { const c = P.checklist.find(x => x.id === t.dataset.check); if (c) { c.done = t.checked; await save(); renderSuivi(); } }
  else if (t.matches('[data-task]')) { const k = P.tasks.find(x => x.id === t.dataset.task); if (k) { k.done = t.checked; await save(); renderSuivi(); if (k.done) toast('Réserve levée'); } }
  else if (t.matches('[data-sec]')) { P.report.sections[t.dataset.sec] = t.checked; await save(); }
  else if (t.id === 'r-title') { P.report.title = t.value.trim(); await save(); }
  else if (t.id === 'r-cname') { P.sign.clientName = t.value.trim(); await save(); }
}

function projectMenu() {
  const c = P.contact;
  menu(P.name, [
    { icon: 'edit', label: 'Modifier les infos', fn: async () => { if (await projectForm(P)) { renderHead(); renderRapport(); } } },
    { icon: 'phone', label: `Appeler ${c.name || 'l’interlocuteur'}`, detail: c.phone, hidden: !c.phone, fn: () => { location.href = 'tel:' + c.phone.replace(/[^\d+]/g, ''); } },
    { icon: 'pin', label: 'Ouvrir l’adresse dans Maps', detail: P.site, hidden: !P.site, fn: () => window.open('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(P.site), '_blank', 'noopener') },
    { icon: 'save', label: 'Sauvegarder ce dossier', fn: snapProject },
    { icon: 'trash', label: 'Supprimer le dossier', danger: true, fn: async () => {
      if (!await confirmBox(`Supprimer « ${P.name} » ?`, { detail: `${plural(PH.length, 'photo')} et toutes les notes seront effacées de cet appareil.` })) return;
      await DB.deleteProject(P.id); P = null; toast('Dossier supprimé'); Nav.back();
    } },
  ]);
}

/* ================= photos ================= */
function exitSelect() { selMode = false; selected.clear(); }
function renderPhotos() {
  const all = ordered(), num = new Map(all.map((ph, i) => [ph.id, i + 1]));
  $('#p-actions', root).innerHTML = selMode
    ? `<div class="selbar grow"><span class="grow">${selected.size ? plural(selected.size, 'photo') + ' sélectionnée' + (selected.size > 1 ? 's' : '') : 'Touche les photos à sélectionner'}</span>
        <button class="ib" data-a="sel-zone" aria-label="Changer de zone" ${selected.size ? '' : 'disabled'}>${icon('zone')}</button>
        <button class="ib" data-a="sel-flag" aria-label="Point d’attention" ${selected.size ? '' : 'disabled'}>${icon('flag')}</button>
        <button class="ib" data-a="sel-del" aria-label="Supprimer" ${selected.size ? '' : 'disabled'}>${icon('trash')}</button>
        <button class="ib" data-a="sel-cancel" aria-label="Quitter la sélection">${icon('close')}</button></div>`
    : `<button class="btn primary" data-a="cam">${icon('camera')}Photo</button><button class="btn" data-a="gal">${icon('image')}Galerie</button>${PH.length > 1 ? `<button class="btn ghost fit" data-a="select" aria-label="Sélectionner plusieurs photos">${icon('check')}</button>` : ''}`;
  $('#p-actions', root).style.marginBottom = selMode ? '0' : '';

  const zc = z => PH.filter(ph => ph.zone === z).length;
  $('#p-zones', root).innerHTML = (P.zones.length ? `<button class="chip ${zoneFilter === null ? 'on' : ''}" data-a="zone" data-z="">Toutes<span class="num">${PH.length}</span></button>` : '')
    + P.zones.map(z => `<button class="chip ${zoneFilter === z ? 'on' : ''}" data-a="zone" data-z="${esc(z)}">${esc(z)}<span class="num">${zc(z)}</span></button>`).join('')
    + `<button class="chip" data-a="zone-add">${icon('plus', 'sm')}Zone</button>`;

  const list = zoneFilter === null ? all : all.filter(ph => ph.zone === zoneFilter);
  const box = $('#p-grid', root);
  if (!PH.length) { box.innerHTML = `<div class="empty"><h3>Aucune photo</h3><p>Prends une photo, annote-la au doigt ou au stylet, pose le matériel dessus.</p></div>`; return; }
  if (!list.length) { box.innerHTML = `<div class="empty">Aucune photo dans « ${esc(zoneFilter)} ». Les prochaines photos y seront rangées.</div>`; return; }
  const tile = ph => `<button class="ph ${selected.has(ph.id) ? 'sel' : ''}" data-a="photo" data-id="${ph.id}" style="background-image:url(${ph.thumb})" aria-label="Photo ${num.get(ph.id)}">
      <span class="tag">${num.get(ph.id)}</span>
      ${selMode ? `<span class="tick">${selected.has(ph.id) ? icon('check', 'sm') : ''}</span>` : `<span class="more" data-a="photo-menu" data-id="${ph.id}" role="button" aria-label="Actions sur la photo ${num.get(ph.id)}">${icon('more')}</span>`}
      ${ph.flag ? `<span class="marks"><span class="mark flag">${icon('flag', 'sm')}</span></span>` : ''}
      ${ph.note ? `<span class="nt ${ph.flag ? '' : 'nomark'}">${esc(ph.note)}</span>` : ''}</button>`;
  if (zoneFilter !== null || !P.zones.length) { box.innerHTML = `<div class="pgrid">${list.map(tile).join('')}</div>`; return; }
  const groups = [...P.zones, ''].map(z => [z, list.filter(ph => (P.zones.includes(ph.zone) ? ph.zone : '') === z)]).filter(([, l]) => l.length);
  box.innerHTML = groups.map(([z, l]) => `<h4 class="zone-h">${z ? esc(z) : 'Sans zone'}<span class="num">${l.length}</span>${z ? `<button class="ib" style="margin:-8px 0 -8px auto;width:36px;height:36px" data-a="zone-menu" data-z="${esc(z)}" aria-label="Actions sur la zone ${esc(z)}">${icon('more')}</button>` : ''}</h4><div class="pgrid">${l.map(tile).join('')}</div>`).join('');
}
function openPhoto(id) {
  if (selMode) { selected.has(id) ? selected.delete(id) : selected.add(id); renderPhotos(); return; }
  Nav.go('editor', { projectId: P.id, photoId: id });
}
async function addPhotos(files, openAfter) {
  files = [...(files || [])]; $('#p-cam', root).value = ''; $('#p-gal', root).value = '';
  if (!files.length || !P) return;
  const b = busy('Import de la photo…'), fresh = [];
  const addrP = SET.address ? getAddress() : Promise.resolve('');
  try {
    for (let i = 0; i < files.length; i++) {
      if (files.length > 1) b.set(`Import ${i + 1}/${files.length}…`);
      const r = await fileToPhoto(files[i]);
      const ph = normalizePhoto({ id: uid(), projectId: P.id, created: Date.now() + i, takenAt: files[i].lastModified || Date.now(), ...r, zone: zoneFilter || '' });
      await DB.put('photos', ph); PH.push(ph); fresh.push(ph);
    }
    await save();
  } catch (err) { toast('Cette image n’a pas pu être importée (' + err.message + ')', { ms: 4200 }); }
  b.done(); renderPhotos();
  const pid = P.id;
  addrP.then(async a => {
    if (!a) return;
    for (const ph of fresh) { const cur = await DB.get('photos', ph.id); if (cur && !cur.address) { cur.address = a; ph.address = a; await DB.put('photos', cur); } }
    if (P && P.id === pid && !P.site) { P.site = a; await saveProject(P); }
  });
  if (openAfter && fresh.length === 1) Nav.go('editor', { projectId: P.id, photoId: fresh[0].id });
  else if (fresh.length) toast(`${plural(fresh.length, 'photo')} ajoutée${fresh.length > 1 ? 's' : ''}${zoneFilter ? ' dans ' + zoneFilter : ''}`);
}
async function addZone() {
  const name = await promptBox({ title: 'Nouvelle zone', placeholder: 'ex. Entrée principale, Local technique', ok: 'Créer', hint: 'Les photos prises quand une zone est sélectionnée y sont rangées automatiquement.' });
  if (!name) return;
  if (!P.zones.includes(name)) P.zones.push(name);
  zoneFilter = name; await save(); renderPhotos();
}
function zoneMenu(z) {
  const i = P.zones.indexOf(z);
  const move = async d => { P.zones.splice(i, 1); P.zones.splice(i + d, 0, z); await save(); renderPhotos(); };
  menu(z, [
    { icon: 'edit', label: 'Renommer', fn: async () => {
      const n = await promptBox({ title: 'Renommer la zone', value: z }); if (!n || n === z) return;
      if (P.zones.includes(n)) { toast('Cette zone existe déjà'); return; }
      P.zones[i] = n; for (const ph of PH) if (ph.zone === z) { ph.zone = n; await DB.put('photos', ph); }
      await save(); renderPhotos();
    } },
    { icon: 'prev', label: 'Monter dans la liste', hidden: i === 0, fn: () => move(-1) },
    { icon: 'next', label: 'Descendre dans la liste', hidden: i === P.zones.length - 1, fn: () => move(1) },
    { icon: 'trash', label: 'Supprimer la zone', detail: 'Les photos sont conservées, sans zone', danger: true, fn: async () => {
      P.zones.splice(i, 1); for (const ph of PH) if (ph.zone === z) { ph.zone = ''; await DB.put('photos', ph); }
      if (zoneFilter === z) zoneFilter = null; await save(); renderPhotos();
    } },
  ]);
}
function photoMenu(id) {
  const ph = PH.find(x => x.id === id); if (!ph) return;
  const all = ordered(), idx = all.indexOf(ph), same = all.filter(x => x.zone === ph.zone), si = same.indexOf(ph);
  const swap = async other => {
    const a = ph.order ?? ph.created, b = other.order ?? other.created;
    ph.order = b; other.order = a; await DB.put('photos', ph); await DB.put('photos', other); PH = await DB.photosOf(P.id); await save(); renderPhotos();
  };
  menu(`Photo ${idx + 1}`, [
    { icon: 'zone', label: 'Ranger dans une zone', detail: ph.zone || 'Sans zone', fn: async () => { const z = await pickZone(P, ph.zone); if (z === null) return; ph.zone = z; await DB.put('photos', ph); await save(); renderPhotos(); } },
    { icon: 'flag', label: ph.flag ? 'Retirer le point d’attention' : 'Marquer comme point d’attention', fn: async () => { ph.flag = !ph.flag; await DB.put('photos', ph); await save(); renderPhotos(); renderSuivi(); } },
    { icon: 'prev', label: 'Déplacer avant', hidden: si <= 0, fn: () => swap(same[si - 1]) },
    { icon: 'next', label: 'Déplacer après', hidden: si < 0 || si >= same.length - 1, fn: () => swap(same[si + 1]) },
    { icon: 'copy', label: 'Dupliquer', detail: 'Pour annoter deux fois la même vue', fn: async () => {
      const copy = { ...JSON.parse(JSON.stringify({ ...ph, blob: undefined })), blob: ph.blob, id: uid(), created: Date.now(), order: (ph.order ?? ph.created) + 0.5 };
      await DB.put('photos', copy); PH = (await DB.photosOf(P.id)).map(normalizePhoto); await save(); renderPhotos(); toast('Photo dupliquée');
    } },
    { icon: 'trash', label: 'Supprimer', danger: true, fn: async () => {
      if (!await confirmBox('Supprimer cette photo ?', { detail: 'Ses annotations et sa note seront effacées.' })) return;
      await DB.del('photos', id); PH = PH.filter(x => x.id !== id); await save(); renderPhotos(); renderSuivi(); renderMat();
    } },
  ]);
}
const selPhotos = () => PH.filter(ph => selected.has(ph.id));
async function selZone() {
  const z = await pickZone(P, null); if (z === null) return;
  for (const ph of selPhotos()) { ph.zone = z; await DB.put('photos', ph); }
  exitSelect(); await save(); renderPhotos();
}
async function selFlag() {
  const list = selPhotos(), on = !list.every(ph => ph.flag);
  for (const ph of list) { ph.flag = on; await DB.put('photos', ph); }
  exitSelect(); await save(); renderPhotos(); renderSuivi();
}
async function selDelete() {
  const n = selected.size;
  if (!await confirmBox(`Supprimer ${plural(n, 'photo')} ?`, { detail: 'Les annotations et les notes seront effacées.' })) return;
  for (const id of selected) await DB.del('photos', id);
  PH = PH.filter(ph => !selected.has(ph.id)); exitSelect(); await save(); renderPhotos(); renderSuivi(); renderMat();
}

/* ================= mémos vocaux ================= */
function renderMemos() {
  $('#p-memocount', root).textContent = AU.length ? plural(AU.length, 'mémo') : '';
  $('#p-memos', root).innerHTML = AU.length ? AU.map(a => `<div class="memo">
      <button class="ib play ${playing === a.id ? 'on' : ''}" data-a="memo-play" data-id="${a.id}" aria-label="${playing === a.id ? 'Arrêter' : 'Écouter'}">${icon(playing === a.id ? 'stop' : 'play')}</button>
      <div class="grow"><div>${esc(a.label || 'Mémo du ' + fmtDate(a.created))}</div><div class="mut small num">${fmtDur(a.dur || 0)}${a.label ? ' — ' + fmtDate(a.created) : ''}</div></div>
      <button class="ib" data-a="memo-menu" data-id="${a.id}" aria-label="Actions sur le mémo">${icon('more')}</button></div>`).join('')
    : '<p class="mut small">Aucun mémo. Pratique quand les mains sont prises ou que le réseau manque.</p>';
  if (!Recorder.supported) { const b = $('#p-rec', root); b.disabled = true; b.lastElementChild.textContent = 'Micro indisponible sur cet appareil'; }
}
function resetRecBtn() { const b = $('#p-rec', root); b.classList.remove('rec'); b.innerHTML = `${icon('mic')}<span>Enregistrer un mémo</span>`; }
async function toggleRecord() {
  const b = $('#p-rec', root);
  if (Recorder.active) {
    clearInterval(recTimer);
    const r = await Recorder.stop(); resetRecBtn();
    if (!r) return;
    const memo = { id: uid(), projectId: P.id, created: Date.now(), dur: r.dur, label: '', blob: r.blob };
    await DB.put('audio', memo); AU.push(memo); renderMemos(); renderTabs(); toast('Mémo enregistré');
    return;
  }
  try {
    Dict.stop(); stopPlayer();
    await Recorder.start();
    b.classList.add('rec');
    const tick = () => { b.innerHTML = `${icon('stop')}<span class="num">Arrêter — ${fmtDur(Recorder.elapsed())}</span>`; };
    tick(); recTimer = setInterval(tick, 500);
  } catch { toast('Micro refusé. Autorise le micro pour ce site dans les réglages du navigateur.', { ms: 4200 }); }
}
function stopPlayer() { if (playing) { player.pause(); if (player.src) URL.revokeObjectURL(player.src); playing = null; } }
function playMemo(id) {
  const was = playing; stopPlayer();
  if (was !== id) { const a = AU.find(x => x.id === id); player.src = URL.createObjectURL(a.blob); player.play().catch(() => toast('Lecture impossible')); playing = id; }
  renderMemos();
}
function memoMenu(id) {
  const a = AU.find(x => x.id === id);
  menu(a.label || 'Mémo vocal', [
    { icon: 'edit', label: 'Donner un titre', fn: async () => { const n = await promptBox({ title: 'Titre du mémo', value: a.label, placeholder: 'ex. Cheminement câbles étage' }); if (n === null) return; a.label = n; await DB.put('audio', a); renderMemos(); } },
    { icon: 'share', label: 'Partager le fichier audio', fn: () => shareOrDownload(a.blob, `memo_${safeName(a.label || fmtDate(a.created, false))}.webm`, a.label || 'Mémo vocal') },
    { icon: 'trash', label: 'Supprimer', danger: true, fn: async () => { stopPlayer(); await DB.del('audio', id); AU = AU.filter(x => x.id !== id); renderMemos(); renderTabs(); } },
  ]);
}

/* ================= suivi : checklist, réserves, points d'attention ================= */
function renderSuivi() {
  const st = projectStats(P, PH), all = ordered(), flagged = all.filter(ph => ph.flag);
  const tasks = [...P.tasks].sort((a, b) => a.done - b.done || b.prio - a.prio || a.created - b.created);
  $('#p-suivi', root).innerHTML = `
    <div class="card"><h3>${icon('list')}Checklist<span class="sp num">${st.checkTotal ? `${st.checkDone} sur ${st.checkTotal}` : ''}</span>
        <button class="ib" style="margin:-10px -8px -10px 0" data-a="check-menu" aria-label="Actions sur la checklist">${icon('more')}</button></h3>
      ${st.checkTotal ? `<div class="progress"><i style="width:${Math.round(st.checkDone / st.checkTotal * 100)}%"></i></div>` : '<p class="mut small">Pars d’un modèle (menu en haut à droite) ou ajoute tes propres points.</p>'}
      ${P.checklist.map(c => `<div class="li ${c.done ? 'done' : ''}"><input type="checkbox" class="cb" data-check="${c.id}" ${c.done ? 'checked' : ''} aria-label="${esc(c.text)}">
        <button class="tx" data-a="check-item" data-id="${c.id}"><span>${esc(c.text)}</span>${c.note ? `<small>${esc(c.note)}</small>` : ''}</button></div>`).join('')}
      <form class="addrow"><input class="inp" id="s-check" placeholder="Ajouter un point à vérifier" autocomplete="off" aria-label="Nouveau point"><button type="button" class="btn" data-a="check-add" aria-label="Ajouter">${icon('plus')}</button></form>
    </div>
    <div class="card"><h3>${icon('alert')}Réserves et actions<span class="sp num">${st.tasksTotal ? (st.tasksOpen ? plural(st.tasksOpen, 'ouverte') : 'toutes levées') : ''}</span></h3>
      ${tasks.length ? '' : '<p class="mut small">Ce qui reste à faire, à demander au client ou à lever avant réception.</p>'}
      ${tasks.map(t => `<div class="li ${t.done ? 'done' : ''}"><input type="checkbox" class="cb" data-task="${t.id}" ${t.done ? 'checked' : ''} aria-label="${esc(t.text)}">
        <span class="dot p${t.prio}" title="Priorité ${PRIOS.find(p => p.key === t.prio)?.name.toLowerCase()}"></span>
        <button class="tx" data-a="task-item" data-id="${t.id}"><span>${esc(t.text)}</span></button></div>`).join('')}
      <form class="addrow wrap"><input class="inp" id="s-task" placeholder="Ajouter une réserve ou une action" autocomplete="off" aria-label="Nouvelle réserve">
        <select class="inp" id="s-prio" style="flex:none;width:112px" aria-label="Priorité">${PRIOS.map(p => `<option value="${p.key}" ${p.key === 2 ? 'selected' : ''}>${p.name}</option>`).join('')}</select>
        <button type="button" class="btn" data-a="task-add" aria-label="Ajouter">${icon('plus')}</button></form>
    </div>
    <div class="card"><h3>${icon('flag')}Points d’attention<span class="sp num">${flagged.length || ''}</span></h3>
      ${flagged.length ? flagged.map(ph => `<button class="flagrow" data-a="photo" data-id="${ph.id}"><span class="th" style="background-image:url(${ph.thumb})"></span>
        <span class="grow"><b>Photo ${all.indexOf(ph) + 1}</b>${ph.zone ? ` <span class="mut">${esc(ph.zone)}</span>` : ''}<span class="mut small" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(ph.note || 'Sans commentaire')}</span></span></button>`).join('')
      : '<p class="mut small">Marque une photo d’un drapeau pour la faire remonter ici et en tête du rapport.</p>'}
    </div>`;
}
function checklistMenu() {
  menu('Checklist', [
    ...CHECKLISTS.map(c => ({ icon: 'list', label: `Ajouter le modèle « ${c.name} »`, detail: `${c.items.length} points`, fn: async () => {
      const have = new Set(P.checklist.map(x => x.text)); P.checklist.push(...checklistFrom(c.key).filter(x => !have.has(x.text))); await save(); renderSuivi();
    } })),
    { icon: 'refresh', label: 'Tout décocher', hidden: !P.checklist.some(c => c.done), fn: async () => { P.checklist.forEach(c => { c.done = false; }); await save(); renderSuivi(); } },
    { icon: 'trash', label: 'Vider la checklist', danger: true, hidden: !P.checklist.length, fn: async () => { if (await confirmBox('Vider la checklist ?', { ok: 'Vider' })) { P.checklist = []; await save(); renderSuivi(); } } },
  ]);
}
function checkItemMenu(id) {
  const c = P.checklist.find(x => x.id === id);
  menu(c.text, [
    { icon: 'note', label: c.note ? 'Modifier la remarque' : 'Ajouter une remarque', detail: c.note, fn: async () => { const n = await promptBox({ title: 'Remarque', label: c.text, value: c.note, multiline: true }); if (n === null) return; c.note = n; await save(); renderSuivi(); } },
    { icon: 'edit', label: 'Modifier le texte', fn: async () => { const n = await promptBox({ title: 'Point à vérifier', value: c.text }); if (!n) return; c.text = n; await save(); renderSuivi(); } },
    { icon: 'trash', label: 'Supprimer', danger: true, fn: async () => { P.checklist = P.checklist.filter(x => x.id !== id); await save(); renderSuivi(); } },
  ]);
}
async function addCheckItem() {
  const inp = $('#s-check', root), text = inp.value.trim(); if (!text) { inp.focus(); return; }
  P.checklist.push({ id: uid(), text, done: false, note: '' }); await save(); renderSuivi(); $('#s-check', root).focus();
}
async function addTask() {
  const inp = $('#s-task', root), text = inp.value.trim(); if (!text) { inp.focus(); return; }
  P.tasks.push({ id: uid(), text, prio: +$('#s-prio', root).value, done: false, created: Date.now() }); await save(); renderSuivi(); $('#s-task', root).focus();
}
function taskMenu(id) {
  const t = P.tasks.find(x => x.id === id);
  menu(t.text, [
    { icon: 'edit', label: 'Modifier', fn: async () => { const n = await promptBox({ title: 'Réserve ou action', value: t.text, multiline: true }); if (!n) return; t.text = n; await save(); renderSuivi(); } },
    ...PRIOS.filter(p => p.key !== t.prio).map(p => ({ icon: 'flag', label: `Priorité ${p.name.toLowerCase()}`, fn: async () => { t.prio = p.key; await save(); renderSuivi(); } })),
    { icon: 'trash', label: 'Supprimer', danger: true, fn: async () => { P.tasks = P.tasks.filter(x => x.id !== id); await save(); renderSuivi(); } },
  ]);
}

/* ================= matériel ================= */
function renderMat() {
  const m = countMat(PH), keys = Object.keys(m), total = keys.reduce((s, k) => s + m[k], 0);
  $('#p-mat', root).innerHTML = `
    <div class="card"><h3>${icon('box')}Relevé sur les photos<span class="sp num">${total ? plural(total, 'équipement') : ''}</span></h3>
      ${keys.length ? keys.map(k => { const d = Catalog.def(k); return `<div class="mat"><img src="${Catalog.url(d)}" alt=""><div class="grow">${esc(d.name)}<div class="mut small">repère ${esc(d.code)}</div></div><span class="q num">${m[k]}</span></div>`; }).join('')
      : '<p class="mut small">Pose des équipements sur tes photos : ils sont comptés ici automatiquement.</p>'}
    </div>
    <div class="card"><h3>${icon('plus')}Lignes ajoutées à la main</h3>
      ${P.extraMat.length ? P.extraMat.map(x => `<div class="mat"><div class="grow">${esc(x.name)}</div><span class="q num">${String(x.qty).replace('.', ',')} ${esc(x.unit)}</span><button class="ib" data-a="mat-del" data-id="${x.id}" aria-label="Supprimer ${esc(x.name)}">${icon('close')}</button></div>`).join('')
      : '<p class="mut small">Câble, goulotte, accessoires, heures… tout ce qui ne se pose pas sur une photo.</p>'}
      <form class="addrow wrap"><input class="inp" id="m-name" placeholder="Désignation" autocomplete="off" aria-label="Désignation">
        <input class="inp" id="m-qty" type="number" inputmode="decimal" min="0" step="any" value="1" style="flex:none;width:74px" aria-label="Quantité">
        <select class="inp" id="m-unit" style="flex:none;width:76px" aria-label="Unité">${UNITS.map(u => `<option>${u}</option>`).join('')}</select>
        <button type="button" class="btn" data-a="mat-add" aria-label="Ajouter">${icon('plus')}</button></form>
    </div>
    <div class="exp"><button class="btn" data-a="mat-copy">${icon('copy')}Copier la liste</button><button class="btn" data-a="mat-csv">${icon('save')}Fichier CSV</button></div>
    <p class="hint" style="margin-top:8px">La liste copiée se colle telle quelle dans un mail de demande de matériel. Le CSV s’ouvre dans Excel.</p>`;
}
async function addMat() {
  const name = $('#m-name', root).value.trim(), qty = parseFloat($('#m-qty', root).value) || 0;
  if (!name) { $('#m-name', root).focus(); return; }
  P.extraMat.push({ id: uid(), name, qty, unit: $('#m-unit', root).value }); await save(); renderMat(); $('#m-name', root).focus();
}
async function delMat(id) { P.extraMat = P.extraMat.filter(x => x.id !== id); await save(); renderMat(); }
async function copyMat() {
  const t = materialText(P, PH); if (!t) return toast('La liste est vide');
  toast(await copyText(t) ? 'Liste copiée' : 'Copie impossible sur cet appareil');
}
function csvMat() { download(materialCsv(P, PH), `materiel_${safeName(P.name)}.csv`); }

/* ================= rapport ================= */
function renderRapport() {
  const S = P.report.sections;
  $('#p-rapport', root).innerHTML = `
    <div class="card"><h3>${icon('file')}Rapport</h3>
      <div class="field"><label for="r-title">Titre du document</label><input class="inp" id="r-title" value="${esc(P.report.title)}" placeholder="${esc(typeOf(P).report)}" autocomplete="off"></div>
      <div class="lbl" style="margin-bottom:2px">Contenu</div>
      ${SECTIONS.map(s => switchHtml('r-sec-' + s.key, s.name, S[s.key]).replace('class="sw"', `class="sw" data-sec="${s.key}"`)).join('')}
      <div class="field" style="margin:14px 0 0"><span class="lbl">Photos par page</span><div class="seg">${[1, 2, 4].map(v => `<button data-a="perpage" data-v="${v}" class="${SET.perPage === v ? 'on' : ''}">${v}</button>`).join('')}</div></div>
    </div>
    <div class="card"><h3>${icon('sign')}Signatures</h3>
      <div class="field"><label for="r-cname">Nom du signataire côté client</label><input class="inp" id="r-cname" value="${esc(P.sign.clientName)}" placeholder="${esc(P.contact.name || 'Nom et fonction')}" autocomplete="off"></div>
      <div class="signs">
        <button class="signbox ${P.sign.client ? 'has' : ''}" data-a="sign-client" ${P.sign.client ? `style="background-image:url(${P.sign.client})" aria-label="Refaire la signature du client"` : ''}>${P.sign.client ? '' : 'Signature du client'}</button>
        <button class="signbox ${P.sign.tech ? 'has' : ''}" data-a="sign-tech" ${P.sign.tech ? `style="background-image:url(${P.sign.tech})" aria-label="Refaire ma signature"` : ''}>${P.sign.tech ? '' : 'Ma signature'}</button>
      </div>
      ${P.sign.client || P.sign.tech ? `<div class="row" style="margin-top:8px"><span class="mut small grow">Signé le ${fmtDate(P.sign.date || Date.now())}</span><button class="btn sm ghost" data-a="sign-clear">Effacer</button></div>` : ''}
    </div>
    <div class="card"><h3>${icon('share')}Exporter</h3>
      <button class="btn primary block" data-a="pdf-share">${icon('share')}Envoyer le rapport PDF</button>
      <div class="exp" style="margin-top:8px"><button class="btn" data-a="preview">${icon('eye')}Aperçu</button><button class="btn" data-a="pdf-save">${icon('save')}Télécharger</button>
        <button class="btn" data-a="zip">${icon('zip')}Photos annotées</button><button class="btn" data-a="snap">${icon('folder')}Sauvegarde</button></div>
      <p class="hint" style="margin-top:8px">« Photos annotées » donne un ZIP d’images. « Sauvegarde » donne un fichier .snap à rouvrir dans SnapNote sur un autre appareil.</p>
    </div>
    <div class="card"><h3>${icon('folder')}État du dossier</h3>
      <div class="seg">${STATUS.map(s => `<button data-a="status" data-v="${s.key}" class="${P.status === s.key ? 'on' : ''}">${s.name}</button>`).join('')}</div>
      <p class="hint" style="margin-top:8px">Créé le ${fmtDate(P.created)}, modifié le ${fmtDate(P.updated)}.</p>
    </div>`;
}
async function sign(who) {
  const img = await signPad(who === 'client' ? `Signature du client${P.sign.clientName ? ' — ' + P.sign.clientName : ''}` : 'Ma signature');
  if (!img) return;
  P.sign[who] = img; P.sign.date = Date.now(); await save(); renderRapport();
}
async function clearSigns() { P.sign.client = ''; P.sign.tech = ''; P.sign.date = 0; await save(); renderRapport(); }
const pdfName = () => `${safeName(reportTitle(P))}_${safeName(P.name)}_${today()}.pdf`;
async function pdf(share) {
  if (!SET.author) toast('Astuce : renseigne ton nom dans les réglages, il apparaîtra sur le rapport', { ms: 3600 });
  const b = busy('Création du PDF…');
  try {
    const blob = await makePdf(P, PH); b.done();
    if (share) await shareOrDownload(blob, pdfName(), P.name); else { download(blob, pdfName()); toast('PDF enregistré dans les téléchargements'); }
  } catch (e) { b.done(); console.error(e); toast('Le PDF n’a pas pu être créé : ' + e.message, { ms: 4500 }); }
}
async function preview() {
  const b = busy('Préparation de l’aperçu…');
  try {
    const pages = await makePreview(P, PH); b.done();
    sheet(`<h2>Aperçu — ${plural(pages.length, 'page')}</h2><div class="preview"></div>
      <div class="foot even"><button class="btn" data-x>Fermer</button><button class="btn" data-dl>${icon('save')}Télécharger</button><button class="btn primary" data-sh>${icon('share')}Envoyer</button></div>`,
    (m, close) => {
      const box = $('.preview', m); pages.forEach(c => box.appendChild(c));
      $('[data-x]', m).onclick = close;
      $('[data-dl]', m).onclick = () => { close(); pdf(false); };
      $('[data-sh]', m).onclick = () => { close(); pdf(true); };
    }, { cls: 'wide' });
  } catch (e) { b.done(); console.error(e); toast('Aperçu impossible : ' + e.message, { ms: 4500 }); }
}
async function zipPhotos() {
  if (!PH.length) return toast('Aucune photo à exporter');
  const b = busy('Export des photos…');
  try { const blob = await exportPhotosZip(P, PH, (i, n) => b.set(`Photo ${i}/${n}…`)); b.done(); await shareOrDownload(blob, `photos_${safeName(P.name)}.zip`, P.name); }
  catch (e) { b.done(); toast('Export impossible : ' + e.message, { ms: 4500 }); }
}
async function snapProject() {
  const b = busy('Préparation de la sauvegarde…');
  try {
    const blob = await exportSnap([P]); b.done();
    const r = await shareOrDownload(blob, `${safeName(P.name)}.snap`, P.name);
    if (r === 'downloaded') toast('Sauvegarde enregistrée dans les téléchargements');
  } catch (e) { b.done(); toast('Sauvegarde impossible : ' + e.message, { ms: 4500 }); }
}
