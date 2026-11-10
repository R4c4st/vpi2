/* Composants d'interface : toast, attente, feuille modale, confirmation, saisie, menu d'actions */
import { esc, icon, $ } from './util.js';

const layers = [];

export function toast(msg, { ms = 2600, action } = {}) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status');
  t.innerHTML = `<span>${esc(msg)}</span>`;
  if (action) {
    const b = document.createElement('button'); b.textContent = action.label;
    b.onclick = () => { t.remove(); action.fn(); };
    t.appendChild(b);
  }
  document.body.appendChild(t);
  setTimeout(() => t.remove(), action ? Math.max(ms, 6000) : ms);
}

export function busy(msg) {
  const b = document.createElement('div');
  b.className = 'busy';
  b.innerHTML = `<div><span class="spin"></span><span class="busy-t">${esc(msg)}</span></div>`;
  document.body.appendChild(b);
  return { set: m => { $('.busy-t', b).textContent = m; }, done: () => b.remove() };
}

/** Feuille modale : en bas sur téléphone, centrée sur tablette. Renvoie close(). */
export function sheet(html, onMount, { dismiss = true, cls = '' } = {}) {
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(ov);
  const layer = { onClose: null };
  const close = () => {
    const i = layers.indexOf(layer);
    if (i < 0) return;
    layers.splice(i, 1);
    document.dispatchEvent(new CustomEvent('sn:overlay-close'));
    ov.remove();
    if (layer.onClose) layer.onClose();
  };
  layer.close = close;
  layers.push(layer);
  if (dismiss) ov.addEventListener('pointerdown', e => { if (e.target === ov) close(); });
  if (onMount) onMount(ov.firstElementChild, close, layer);
  return close;
}
/** Ferme la feuille du dessus (touche retour). */
export function closeTop() { const l = layers[layers.length - 1]; if (l) { l.close(); return true; } return false; }

export function confirmBox(msg, { ok = 'Supprimer', danger = true, detail = '' } = {}) {
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    sheet(`<h2>${esc(msg)}</h2>${detail ? `<p class="mut">${esc(detail)}</p>` : ''}
      <div class="foot"><button class="btn" data-v="0">Annuler</button><button class="btn ${danger ? 'danger' : 'primary'}" data-v="1">${esc(ok)}</button></div>`,
    (m, close, layer) => {
      layer.onClose = () => fin(false);
      m.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { fin(b.dataset.v === '1'); close(); } });
    }, { cls: 'small' });
  });
}

export function promptBox({ title, label = '', value = '', placeholder = '', ok = 'Valider', type = 'text', multiline = false, hint = '' }) {
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    const field = multiline
      ? `<textarea class="inp" id="pb-v" rows="4" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`
      : `<input class="inp" id="pb-v" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off">`;
    sheet(`<h2>${esc(title)}</h2><div class="field">${label ? `<label for="pb-v">${esc(label)}</label>` : ''}${field}${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>
      <div class="foot"><button class="btn" data-x>Annuler</button><button class="btn primary" data-ok>${esc(ok)}</button></div>`,
    (m, close, layer) => {
      layer.onClose = () => fin(null);
      const inp = $('#pb-v', m);
      setTimeout(() => { inp.focus(); if (inp.select && !multiline) inp.select(); }, 30);
      const valid = () => { fin(inp.value.trim()); close(); };
      $('[data-ok]', m).onclick = valid;
      $('[data-x]', m).onclick = close;
      if (!multiline) inp.addEventListener('keydown', e => { if (e.key === 'Enter') valid(); });
    }, { cls: 'small' });
  });
}

/** Menu d'actions. items : [{ icon, label, fn, danger, hidden, detail }] */
export function menu(title, items) {
  const list = items.filter(i => i && !i.hidden);
  sheet(`${title ? `<h2>${esc(title)}</h2>` : ''}<div class="menu">${list.map((it, i) =>
    `<button class="menu-i ${it.danger ? 'danger' : ''}" data-i="${i}">${icon(it.icon || 'chevR')}<span>${esc(it.label)}${it.detail ? `<small>${esc(it.detail)}</small>` : ''}</span></button>`).join('')}</div>`,
  (m, close) => {
    m.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; close(); list[+b.dataset.i].fn(); });
  }, { cls: 'small' });
}

/** Interrupteur accessible. */
export const switchHtml = (id, label, checked, hint = '') =>
  `<label class="sw-row"><span>${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ''}</span><input type="checkbox" class="sw" id="${id}" ${checked ? 'checked' : ''}></label>`;
