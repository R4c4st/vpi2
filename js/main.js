/* Démarrage de SnapNote */
import { $, esc } from './core/util.js';
import { DB, importFromV3 } from './core/db.js';
import { SET, saveSet } from './core/settings.js';
import { Catalog } from './core/catalog.js';
import { Nav } from './core/nav.js';
import { toast, sheet } from './core/ui.js';
import { registerServiceWorker } from './version.js';
import * as Home from './views/home.js';
import * as Project from './views/project.js';
import * as Editor from './views/editor.js';
import * as Settings from './views/settings.js';
import { projectForm } from './views/forms.js';

function welcome() {
  sheet(`<div class="welcome"><img src="icons/icon-192.png" alt=""><h2>Bienvenue dans SnapNote</h2>
      <p class="mut" style="margin-bottom:18px">Photos annotées, matériel, checklists et rapport PDF : tout ton relevé de terrain dans une seule appli, même sans réseau.</p>
      <div class="field"><label for="w-name">Ton nom, pour signer les rapports</label><input class="inp" id="w-name" value="${esc(SET.author)}" placeholder="Prénom Nom" autocomplete="name"></div>
      <div class="field"><label for="w-co">Ta société</label><input class="inp" id="w-co" value="${esc(SET.company)}" placeholder="Facultatif" autocomplete="organization"></div>
      <p class="hint" style="text-align:left">Tu pourras ajouter ton logo et tes coordonnées dans les réglages.</p></div>
    <div class="foot"><button class="btn primary block" data-ok>Commencer</button></div>`,
  (m, close, layer) => {
    const done = () => saveSet({ author: $('#w-name', m).value.trim(), company: $('#w-co', m).value.trim(), onboarded: true });
    layer.onClose = done;
    $('[data-ok]', m).onclick = close;
  }, { cls: 'small', dismiss: false });
}

async function boot() {
  Home.mount($('#v-home')); Project.mount($('#v-project')); Editor.mount($('#v-editor')); Settings.mount($('#v-settings'));
  Nav.register('home', Home); Nav.register('project', Project); Nav.register('editor', Editor); Nav.register('settings', Settings);
  try { await DB.open(); }
  catch (e) {
    $('#app').innerHTML = `<div style="padding:28px;max-width:520px"><h1 style="font-size:20px;margin-bottom:10px">Stockage indisponible</h1><p>SnapNote n’a pas pu ouvrir son espace de stockage (${esc(e.message || e)}). Vérifie que tu n’es pas en navigation privée et qu’il reste de la place sur l’appareil, puis relance l’appli.</p></div>`;
    return;
  }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch {}
  const recovered = await importFromV3();
  await Catalog.load();
  Nav.bindBackButton();
  await Nav.go('home');
  if (recovered) toast(`${recovered} dossier${recovered > 1 ? 's' : ''} repris de la version précédente`, { ms: 4200 });
  if (!SET.onboarded) welcome();
  else if (new URLSearchParams(location.search).get('action') === 'new') { const p = await projectForm(); if (p) Nav.go('project', { id: p.id }); }
  registerServiceWorker();
}

// Une erreur imprévue ne doit jamais laisser l'utilisateur sans explication
addEventListener('unhandledrejection', e => { console.error(e.reason); toast('Un problème est survenu. Tes données sont intactes ; réessaie.', { ms: 4200 }); });
addEventListener('error', e => { if (e.error) console.error(e.error); });

boot();
