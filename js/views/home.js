/* Accueil : tous les dossiers, recherche, filtres, sauvegarde */
import { $, esc, icon, plural, ago, debounce, uid, today, shareOrDownload } from '../core/util.js';
import { DB } from '../core/db.js';
import { Nav } from '../core/nav.js';
import { SET } from '../core/settings.js';
import { toast, busy, menu, confirmBox } from '../core/ui.js';
import { normalizeProject, typeOf, saveProject } from '../core/model.js';
import { STATUS } from '../data/templates.js';
import { projectForm } from './forms.js';
import { exportSnap, importSnap, markBackup } from '../export/exports.js';
import { createDemo } from '../data/demo.js';

let root, projects = [], filter = 'active', query = '';
const DAY = 86400000;

export function mount(el) {
  root = el;
  el.innerHTML = `
    <header class="bar">
      <img class="logo" src="icons/icon-192.png" alt="">
      <div class="bar-t"><h1>SnapNote</h1></div>
      <button class="ib" data-a="import" aria-label="Importer une sauvegarde">${icon('upload')}</button>
      <button class="ib" data-a="settings" aria-label="Réglages">${icon('gear')}</button>
    </header>
    <div class="scroll"><div class="wrap">
      <p class="lead" id="h-lead"></p>
      <div id="h-notice"></div>
      <label class="search">${icon('search')}<input id="h-q" type="search" placeholder="Rechercher un dossier, un client, une référence" autocomplete="off" aria-label="Rechercher"></label>
      <div class="chips" id="h-filters"></div>
      <div class="plist" id="h-list"></div>
    </div></div>
    <button class="btn primary fab" data-a="new">${icon('plus')}Nouveau dossier</button>
    <input type="file" id="h-file" accept=".snap,.zip,.json,application/json,application/zip,application/octet-stream" hidden>`;

  $('#h-q', el).addEventListener('input', debounce(e => { query = e.target.value.trim().toLowerCase(); renderList(); }, 120));
  $('#h-file', el).onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await doImport(f); };
  el.addEventListener('click', async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'new') { const p = await projectForm(); if (p) Nav.go('project', { id: p.id }); }
    else if (a === 'settings') Nav.go('settings');
    else if (a === 'import') $('#h-file', el).click();
    else if (a === 'backup') backupAll();
    else if (a === 'demo') { const b = busy('Création du dossier d’exemple…'); try { const p = await createDemo(); b.done(); Nav.go('project', { id: p.id }); } catch (err) { b.done(); toast('Impossible de créer l’exemple : ' + err.message); } }
    const f = e.target.closest('[data-f]'); if (f) { filter = f.dataset.f; renderFilters(); renderList(); }
    const more = e.target.closest('[data-more]'); if (more) return projectMenu(more.dataset.more);
    const open = e.target.closest('[data-open]'); if (open) Nav.go('project', { id: open.dataset.open });
  });
}

export async function show() {
  projects = (await DB.all('projects')).map(normalizeProject).sort((a, b) => (b.pinned - a.pinned) || (b.updated - a.updated));
  renderLead(); renderNotice(); renderFilters(); renderList();
}

function renderLead() {
  const act = projects.filter(p => p.status === 'active');
  const photos = projects.reduce((s, p) => s + (p.count || 0), 0);
  const open = act.reduce((s, p) => s + p.tasks.filter(t => !t.done).length, 0);
  $('#h-lead', root).innerHTML = projects.length
    ? `<b>${plural(act.length, 'dossier')} en cours</b>, ${plural(photos, 'photo')}${open ? `, <b>${plural(open, 'réserve')} à lever</b>` : ''}.`
    : 'Tes relevés de terrain, du premier coup d’œil au rapport signé.';
}
function renderNotice() {
  const oldest = projects.reduce((m, p) => Math.min(m, p.created), Date.now());
  const ref = SET.lastBackup || oldest, late = projects.length && Date.now() - ref > 14 * DAY;
  $('#h-notice', root).innerHTML = late ? `<div class="notice">${icon('alert')}<span>${SET.lastBackup ? 'Dernière sauvegarde ' + ago(SET.lastBackup) : 'Aucune sauvegarde pour l’instant'}. Les données ne sont que sur cet appareil.</span><button class="btn sm" data-a="backup">Sauvegarder</button></div>` : '';
}
function renderFilters() {
  const n = k => projects.filter(p => k === 'all' || p.status === k).length;
  const items = [...STATUS.map(s => [s.key, s.key === 'done' ? 'Terminés' : s.key === 'archived' ? 'Archivés' : 'En cours']), ['all', 'Tous']];
  $('#h-filters', root).innerHTML = items.map(([k, name]) => `<button class="chip ${filter === k ? 'on' : ''}" data-f="${k}">${name}<span class="num">${n(k)}</span></button>`).join('');
}
function renderList() {
  const list = projects.filter(p => (query || filter === 'all' || p.status === filter) && (!query || [p.name, p.client, p.site, p.ref, p.contact.name].join(' ').toLowerCase().includes(query)));
  const box = $('#h-list', root);
  if (!projects.length) {
    box.innerHTML = `<div class="empty" style="grid-column:1/-1"><h3>Aucun dossier pour l’instant</h3><p>Crée ton premier dossier, ou ouvre l’exemple pour voir ce que l’appli sait faire.</p>
      <div class="row wrap" style="justify-content:center"><button class="btn primary" data-a="new">${icon('plus')}Nouveau dossier</button><button class="btn ghost" data-a="demo">${icon('eye')}Voir un exemple</button></div></div>`;
    return;
  }
  if (!list.length) { box.innerHTML = `<div class="empty" style="grid-column:1/-1">${query ? 'Aucun dossier ne correspond à cette recherche.' : 'Aucun dossier dans cette catégorie.'}</div>`; return; }
  box.innerHTML = list.map(p => {
    const open = p.tasks.filter(t => !t.done).length, done = p.checklist.filter(c => c.done).length;
    return `<article class="pc st-${p.status}">
      <button class="pc-main" data-open="${p.id}" aria-label="Ouvrir ${esc(p.name)}">
        <div class="pc-cover" ${p.cover ? `style="background-image:url(${p.cover})"` : ''}>${p.cover ? '' : icon('folder')}</div>
        <div class="pc-body">
          <div class="pc-top">${p.pinned ? `<span class="star">${icon('star', 'sm')}</span>` : ''}<span class="badge">${esc(typeOf(p).short)}</span>${p.ref ? `<span>${esc(p.ref)}</span>` : ''}</div>
          <h3>${esc(p.name)}</h3>
          <p class="mut">${esc([p.client, p.site].filter(Boolean).join(', ') || 'Client non renseigné')}</p>
          <div class="pc-meta">
            <span>${icon('image', 'sm')}<span class="num">${p.count || 0}</span></span>
            ${p.checklist.length ? `<span>${icon('list', 'sm')}<span class="num">${done}/${p.checklist.length}</span></span>` : ''}
            ${open ? `<span class="warn">${icon('alert', 'sm')}<span class="num">${open}</span></span>` : ''}
            <span style="margin-left:auto">${ago(p.updated)}</span>
          </div>
        </div>
      </button>
      <button class="ib pc-more" data-more="${p.id}" aria-label="Actions sur ${esc(p.name)}">${icon('more')}</button>
    </article>`;
  }).join('');
}

function projectMenu(id) {
  const p = projects.find(x => x.id === id); if (!p) return;
  const setStatus = async s => { p.status = s; await saveProject(p); show(); toast(s === 'done' ? 'Dossier terminé' : s === 'archived' ? 'Dossier archivé' : 'Dossier rouvert'); };
  menu(p.name, [
    { icon: 'star', label: p.pinned ? 'Retirer des favoris' : 'Mettre en favori', fn: async () => { p.pinned = !p.pinned; await DB.put('projects', p); show(); } },
    { icon: 'check', label: 'Marquer comme terminé', hidden: p.status !== 'active', fn: () => setStatus('done') },
    { icon: 'refresh', label: 'Rouvrir le dossier', hidden: p.status === 'active', fn: () => setStatus('active') },
    { icon: 'box', label: 'Archiver', hidden: p.status === 'archived', fn: () => setStatus('archived') },
    { icon: 'copy', label: 'Dupliquer la structure', detail: 'Mêmes infos, zones et checklist, sans les photos', fn: () => duplicate(p) },
    { icon: 'save', label: 'Sauvegarder ce dossier', fn: () => backup([p], p.name) },
    { icon: 'trash', label: 'Supprimer', danger: true, fn: async () => {
      if (!await confirmBox(`Supprimer « ${p.name} » ?`, { detail: `${plural(p.count || 0, 'photo')} et toutes les notes seront effacées de cet appareil.` })) return;
      await DB.deleteProject(p.id); show(); toast('Dossier supprimé');
    } },
  ]);
}
async function duplicate(p) {
  const copy = normalizeProject(JSON.parse(JSON.stringify({ ...p, id: uid(), name: p.name + ' (copie)', created: Date.now(), updated: Date.now(), count: 0, cover: '', flags: 0, pinned: false, status: 'active', note: '', tasks: [], sign: {} })));
  copy.checklist.forEach(c => { c.done = false; c.note = ''; c.id = uid(); });
  await DB.put('projects', copy); await show(); toast('Dossier dupliqué');
}

async function backup(list, label) {
  const b = busy('Préparation de la sauvegarde…');
  try {
    const blob = await exportSnap(list, (i, n) => b.set(`Sauvegarde ${i}/${n}…`));
    b.done();
    const name = list.length === 1 ? `${label.normalize('NFD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_').slice(0, 50) || 'dossier'}.snap` : `SnapNote_sauvegarde_${today()}.snap`;
    const r = await shareOrDownload(blob, name, 'Sauvegarde SnapNote');
    if (r !== 'cancelled' && list.length > 1) { markBackup(); renderNotice(); }
    if (r === 'downloaded') toast('Sauvegarde enregistrée dans les téléchargements');
  } catch (e) { b.done(); toast('Sauvegarde impossible : ' + e.message, { ms: 4500 }); }
}
export const backupAll = async () => backup(await DB.all('projects'), 'tout');
export async function doImport(file) {
  const b = busy('Import en cours…');
  try { const n = await importSnap(file); b.done(); toast(n ? `${plural(n, 'dossier')} importé${n > 1 ? 's' : ''}` : 'Rien à importer'); if (Nav.current()?.name === 'home') show(); }
  catch (e) { b.done(); toast('Import impossible : ' + e.message, { ms: 4500 }); }
}
