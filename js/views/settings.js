/* Réglages : profil repris sur les rapports, apparence, préférences terrain, données */
import { $, esc, icon, debounce, fmtBytes, ago, plural } from '../core/util.js';
import { DB } from '../core/db.js';
import { Nav } from '../core/nav.js';
import { SET, saveSet } from '../core/settings.js';
import { Catalog } from '../core/catalog.js';
import { toast, busy, confirmBox, switchHtml } from '../core/ui.js';
import { fileToDataURL } from '../core/images.js';
import { backupAll, doImport } from './home.js';
import { createDemo } from '../data/demo.js';
import { VERSION, checkForUpdate } from '../version.js';

let root;
const seg = (key, opts) => `<div class="seg">${opts.map(([v, name]) => `<button data-seg="${key}" data-v="${v}" class="${String(SET[key]) === String(v) ? 'on' : ''}">${name}</button>`).join('')}</div>`;
const SWITCHES = [
  ['openEditor', 'Ouvrir l’éditeur après chaque photo', 'Désactive pour enchaîner les prises de vue'],
  ['address', 'Relever l’adresse par GPS', 'À la prise de vue, avec du réseau'],
  ['numbers', 'Numéroter les équipements', 'L1, L2, BP1… sur les photos et le rapport'],
  ['fingerDraw', 'Dessiner au doigt même avec un stylet', 'Sinon, une fois le stylet détecté, le doigt zoome et déplace'],
  ['dateTime', 'Date et heure sous les photos du rapport', ''],
];

export function mount(el) {
  root = el;
  el.addEventListener('click', onClick);
  el.addEventListener('change', onChange);
  el.addEventListener('input', debounce(e => {
    const k = e.target.dataset.set; if (!k) return;
    saveSet({ [k]: e.target.value.trim() });
  }, 300));
}

export async function show() {
  let usage = '';
  try { const est = await navigator.storage.estimate(); usage = `${fmtBytes(est.usage || 0)} utilisés sur cet appareil`; } catch {}
  const nP = await DB.count('projects'), nPh = await DB.count('photos'), icons = Catalog.custom();
  const field = (k, label, ph = '', type = 'text') => `<div class="field"><label for="st-${k}">${label}</label><input class="inp" id="st-${k}" data-set="${k}" type="${type}" value="${esc(SET[k])}" placeholder="${esc(ph)}" autocomplete="off"></div>`;
  root.innerHTML = `
    <header class="bar"><button class="ib" data-a="back" aria-label="Retour">${icon('back')}</button><div class="bar-t"><h1>Réglages</h1></div></header>
    <div class="scroll"><div class="wrap" style="max-width:720px">
      <section class="set-sec"><h3>Profil</h3>
        <div class="card"><p class="hint" style="margin-bottom:12px">Ces informations signent tes rapports.</p>
          <div class="grid2">${field('author', 'Nom', 'Prénom Nom')}${field('title', 'Fonction', 'ex. Technicien courant faible')}</div>
          ${field('company', 'Société', '')}
          <div class="grid2">${field('phone', 'Téléphone', '', 'tel')}${field('email', 'E-mail', '', 'email')}</div>
          <div class="lbl" style="margin-bottom:6px">Logo sur la page de garde</div>
          <div class="row"><div class="logo-prev" ${SET.logo ? `style="background-image:url(${SET.logo})"` : ''}></div>
            <button class="btn" data-a="logo">${icon('image')}${SET.logo ? 'Changer' : 'Choisir une image'}</button>${SET.logo ? `<button class="btn ghost" data-a="logo-del">Retirer</button>` : ''}</div>
        </div></section>
      <section class="set-sec"><h3>Apparence</h3>
        <div class="card"><div class="field"><span class="lbl">Thème</span>${seg('theme', [['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']])}<span class="hint">Le thème clair se lit mieux en plein soleil.</span></div>
          <div class="field" style="margin-bottom:0"><span class="lbl">Taille du texte des notes</span>${seg('fs', [[0, 'Petit'], [1, 'Moyen'], [2, 'Grand'], [3, 'Très grand']])}</div></div></section>
      <section class="set-sec"><h3>Sur le terrain</h3>
        <div class="card">${SWITCHES.map(([k, label, hint]) => switchHtml('st-' + k, label, SET[k], hint).replace('class="sw"', `class="sw" data-sw="${k}"`)).join('')}</div></section>
      <section class="set-sec"><h3>Mes icônes</h3>
        <div class="card">${icons.length ? icons.map(i => `<div class="icn-row"><img src="${i.img}" alt=""><span class="grow">${esc(i.name)} <span class="mut">(${esc(i.code)})</span></span><button class="ib" data-a="icon-del" data-id="${i.id}" aria-label="Supprimer l’icône ${esc(i.name)}">${icon('trash')}</button></div>`).join('')
          : '<p class="mut small">Aucune icône perso. Dans l’éditeur photo, onglet Matériel, « Depuis une photo » transforme la photo d’un produit en icône.</p>'}</div></section>
      <section class="set-sec"><h3>Données</h3>
        <div class="card"><p style="margin-bottom:4px">${plural(nP, 'dossier')}, ${plural(nPh, 'photo')}${usage ? ' — ' + usage : ''}</p>
          <p class="hint" style="margin-bottom:12px">Tout est stocké sur cet appareil, rien n’est envoyé en ligne. ${SET.lastBackup ? 'Dernière sauvegarde complète ' + ago(SET.lastBackup) + '.' : 'Pense à sauvegarder régulièrement.'}</p>
          <div class="exp"><button class="btn primary" data-a="backup">${icon('save')}Tout sauvegarder</button><button class="btn" data-a="import">${icon('upload')}Importer</button></div>
          <button class="btn ghost block" data-a="demo" style="margin-top:8px">${icon('eye')}Créer le dossier d’exemple</button>
          <input type="file" id="st-file" accept=".snap,.zip,.json,application/json,application/zip,application/octet-stream" hidden><input type="file" id="st-logo" accept="image/*" hidden>
        </div></section>
      <section class="set-sec"><h3>À propos</h3>
        <div class="card"><p>SnapNote ${VERSION}</p><p class="hint" style="margin:4px 0 12px">Fonctionne sans réseau une fois installée. Seules la dictée et l’adresse GPS ont besoin d’une connexion.</p>
          <button class="btn" data-a="update">${icon('refresh')}Rechercher une mise à jour</button></div></section>
    </div></div>`;
  $('#st-file', root).onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { await doImport(f); show(); } };
  $('#st-logo', root).onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { saveSet({ logo: await fileToDataURL(f, { max: 420 }) }); show(); toast('Logo enregistré'); } catch { toast('Image illisible'); }
  };
}

async function onClick(e) {
  const s = e.target.closest('[data-seg]');
  if (s) { const k = s.dataset.seg, v = s.dataset.v; saveSet({ [k]: k === 'fs' ? +v : v }); show(); return; }
  const a = e.target.closest('[data-a]'); if (!a) return;
  const act = a.dataset.a;
  if (act === 'back') Nav.back();
  else if (act === 'logo') $('#st-logo', root).click();
  else if (act === 'logo-del') { saveSet({ logo: '' }); show(); }
  else if (act === 'backup') { await backupAll(); show(); }
  else if (act === 'import') $('#st-file', root).click();
  else if (act === 'demo') { const b = busy('Création du dossier d’exemple…'); try { await createDemo(); b.done(); toast('Dossier d’exemple créé'); show(); } catch (err) { b.done(); toast('Impossible : ' + err.message); } }
  else if (act === 'icon-del') {
    if (!await confirmBox('Supprimer cette icône ?', { detail: 'Les repères déjà posés resteront en place, sans image.' })) return;
    await Catalog.removeCustom(a.dataset.id); show();
  } else if (act === 'update') toast(await checkForUpdate());
}
function onChange(e) { const k = e.target.dataset.sw; if (k) saveSet({ [k]: e.target.checked }); }
