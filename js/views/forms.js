/* Formulaires et sélecteurs réutilisés par plusieurs écrans */
import { $, esc, icon } from '../core/util.js';
import { DB } from '../core/db.js';
import { sheet, toast, promptBox } from '../core/ui.js';
import { newProject, checklistFrom, saveProject } from '../core/model.js';
import { TYPES, CHECKLISTS } from '../data/templates.js';
import { getAddress } from '../core/media.js';

/** Création ou modification d'un dossier. Renvoie le dossier enregistré, ou null si annulé. */
export function projectForm(existing) {
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    const isNew = !existing, p = existing || { name: '', type: 'vpi', ref: '', client: '', site: '', contact: { name: '', phone: '', email: '' } };
    sheet(`<h2>${isNew ? 'Nouveau dossier' : 'Infos du dossier'}</h2>
      <div class="field"><label for="pf-name">Nom du dossier</label><input class="inp" id="pf-name" value="${esc(p.name)}" placeholder="ex. Mairie — contrôle d'accès" autocomplete="off"></div>
      <div class="grid2">
        <div class="field"><label for="pf-type">Type</label><select class="inp" id="pf-type">${TYPES.map(t => `<option value="${t.key}" ${p.type === t.key ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="pf-ref">Référence / n° d'affaire</label><input class="inp" id="pf-ref" value="${esc(p.ref)}" autocomplete="off"></div>
      </div>
      ${isNew ? `<div class="field"><label for="pf-tpl">Checklist de départ</label><select class="inp" id="pf-tpl"><option value="">Aucune</option>${CHECKLISTS.map(c => `<option value="${c.key}">${esc(c.name)} (${c.items.length} points)</option>`).join('')}</select></div>` : ''}
      <div class="field"><label for="pf-client">Client</label><input class="inp" id="pf-client" value="${esc(p.client)}" autocomplete="off"></div>
      <div class="field"><label for="pf-site">Site / adresse</label><div class="row"><input class="inp grow" id="pf-site" value="${esc(p.site)}" autocomplete="off"><button type="button" class="btn ghost" id="pf-loc" aria-label="Utiliser ma position">${icon('pin')}</button></div></div>
      <h4>Interlocuteur sur site</h4>
      <div class="field"><input class="inp" id="pf-cn" value="${esc(p.contact.name)}" placeholder="Nom" autocomplete="off" aria-label="Nom de l'interlocuteur"></div>
      <div class="grid2">
        <div class="field"><input class="inp" id="pf-cp" type="tel" value="${esc(p.contact.phone)}" placeholder="Téléphone" autocomplete="off" aria-label="Téléphone"></div>
        <div class="field"><input class="inp" id="pf-ce" type="email" value="${esc(p.contact.email)}" placeholder="E-mail" autocomplete="off" aria-label="E-mail"></div>
      </div>
      <div class="foot"><button class="btn" data-x>Annuler</button><button class="btn primary" id="pf-ok">${isNew ? 'Créer le dossier' : 'Enregistrer'}</button></div>`,
    (m, close, layer) => {
      layer.onClose = () => fin(null);
      const v = id => $('#' + id, m).value.trim();
      if (isNew) setTimeout(() => $('#pf-name', m).focus(), 40);
      $('[data-x]', m).onclick = close;
      $('#pf-loc', m).onclick = async () => {
        toast('Recherche de la position…');
        const a = await getAddress();
        if (a) { $('#pf-site', m).value = a; toast('Adresse trouvée'); } else toast('Position indisponible. Vérifie le GPS et le réseau.');
      };
      $('#pf-ok', m).onclick = async () => {
        if (!v('pf-name')) { $('#pf-name', m).focus(); toast('Donne un nom au dossier'); return; }
        const data = { name: v('pf-name'), type: v('pf-type'), ref: v('pf-ref'), client: v('pf-client'), site: v('pf-site'), contact: { name: v('pf-cn'), phone: v('pf-cp'), email: v('pf-ce') } };
        let out;
        if (isNew) { out = newProject(data); out.checklist = checklistFrom(v('pf-tpl')); await DB.put('projects', out); }
        else { out = Object.assign(existing, data); await saveProject(out); }
        fin(out); close();
      };
    });
  });
}

/** Choix d'une zone. Renvoie le nom, '' pour « sans zone », ou null si annulé. Crée la zone au besoin. */
export function pickZone(project, current = '') {
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    sheet(`<h2>Zone de la photo</h2><div class="menu">
        ${project.zones.map((z, i) => `<button class="menu-i" data-z="${i}">${icon(z === current ? 'check' : 'zone')}<span>${esc(z)}</span></button>`).join('')}
        <button class="menu-i" data-z="-1">${icon(current === '' ? 'check' : 'close')}<span>Sans zone</span></button>
        <button class="menu-i" data-z="new">${icon('plus')}<span>Nouvelle zone…</span></button></div>`,
    (m, close, layer) => {
      layer.onClose = () => fin(null);
      m.addEventListener('click', async e => {
        const b = e.target.closest('[data-z]'); if (!b) return;
        const z = b.dataset.z;
        if (z === 'new') {
          layer.onClose = null; close();
          const name = await promptBox({ title: 'Nouvelle zone', placeholder: 'ex. Entrée principale, Local technique', ok: 'Créer' });
          if (!name) return fin(null);
          if (!project.zones.includes(name)) { project.zones.push(name); await saveProject(project); }
          return fin(name);
        }
        fin(z === '-1' ? '' : project.zones[+z]); close();
      });
    }, { cls: 'small' });
  });
}

/** Zone de signature au doigt ou au stylet. Renvoie une image (dataURL) ou null. */
export function signPad(title) {
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    sheet(`<h2>${esc(title)}</h2><canvas class="signpad"></canvas>
      <div class="foot"><button class="btn ghost" data-clear>Effacer</button><span class="grow"></span><button class="btn" data-x>Annuler</button><button class="btn primary" data-ok>Valider</button></div>`,
    (m, close, layer) => {
      layer.onClose = () => fin(null);
      const c = $('canvas', m); let ctx, drawn = false, last = null;
      const init = () => {
        const r = c.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
        c.width = Math.round(r.width * d); c.height = Math.round(r.height * d);
        ctx = c.getContext('2d'); ctx.scale(d, d);
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, r.width, r.height);
        ctx.strokeStyle = '#10182b'; ctx.lineCap = ctx.lineJoin = 'round'; drawn = false;
      };
      requestAnimationFrame(init);
      const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      c.addEventListener('pointerdown', e => { e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch {} last = pos(e); });
      c.addEventListener('pointermove', e => {
        if (!last) return;
        const p = pos(e); ctx.lineWidth = e.pointerType === 'pen' ? 1.2 + (e.pressure || 0.5) * 2.6 : 2.4;
        ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); last = p; drawn = true;
      });
      const up = () => { last = null; };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      $('[data-clear]', m).onclick = init;
      $('[data-x]', m).onclick = close;
      $('[data-ok]', m).onclick = () => { if (!drawn) { toast('Signe dans le cadre blanc'); return; } fin(c.toDataURL('image/jpeg', 0.9)); close(); };
    });
  });
}
