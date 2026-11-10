/* Dictée vocale : le texte reconnu arrive dans un champ librement modifiable.
   Commandes parlées : « virgule », « point », « à la ligne », « deux points »… */
import { $, icon } from './util.js';
import { toast, confirmBox } from './ui.js';

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, active = false, cur = null, last = null;

function clean(t) {
  t = ' ' + t.trim() + ' ';
  const rep = [[/\s+point à la ligne\s+/gi, '.\n'], [/\s+(à la ligne|nouvelle ligne)\s+/gi, '\n'], [/\s+point virgule\s+/gi, ' ; '], [/\s+virgule\s+/gi, ', '],
    [/\s+point d'interrogation\s+/gi, ' ? '], [/\s+point d'exclamation\s+/gi, ' ! '], [/\s+deux points\s+/gi, ' : '], [/\s+point final\s+/gi, '. '],
    [/\s+ouvrez la parenthèse\s+/gi, ' ('], [/\s+fermez la parenthèse\s+/gi, ') ']];
  for (const [a, b] of rep) t = t.replace(a, b);
  return t.replace(/ +([,.)])/g, '$1').replace(/\( +/g, '(').replace(/\n +/g, '\n').trim();
}

function insert(raw) {
  const ta = cur && cur.ta; if (!ta) return;
  let t = clean(raw); if (!t) return;
  const start = ta.selectionStart ?? ta.value.length, end = ta.selectionEnd ?? start;
  const before = ta.value.slice(0, start), after = ta.value.slice(end), prev = before.trimEnd();
  if (!prev || /[.!?\n]$/.test(prev)) t = t[0].toUpperCase() + t.slice(1);
  if (before && !/[\s\n(]$/.test(before) && !/^[,.)]/.test(t)) t = ' ' + t;
  ta.value = before + t + after;
  const pos = before.length + t.length;
  ta.setSelectionRange(pos, pos);
  last = { ta, start: before.length, text: t };
  if (cur.undo) cur.undo.disabled = false;
  ta.dispatchEvent(new Event('input', { bubbles: true }));
}

function start() {
  const r = new SR(); rec = r;
  r.lang = 'fr-FR'; r.continuous = true; r.interimResults = true;
  r.onresult = e => {
    let tmp = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      if (res.isFinal) insert(res[0].transcript); else tmp += res[0].transcript;
    }
    if (cur && cur.interim) cur.interim.textContent = tmp;
  };
  r.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { toast('Micro refusé. Autorise le micro pour ce site dans les réglages du navigateur.'); Dict.stop(); }
    else if (e.error === 'network') { toast('La dictée a besoin du réseau. Hors connexion, utilise un mémo vocal.', { ms: 4200 }); Dict.stop(); }
  };
  r.onend = () => { if (active && rec === r) { try { r.start(); } catch { Dict.stop(); } } };
  try { r.start(); } catch { Dict.stop(); }
}

export const Dict = {
  supported: !!SR,
  /** Installe les boutons de dictée dans `box` pour le champ `ta`. */
  mount(box, ta, { clear = true } = {}) {
    box.classList.add('dict');
    box.innerHTML = `<button type="button" class="btn sm mic">${icon('mic')}<span>Dicter</span></button>
      <button type="button" class="btn sm ghost undo-d" disabled>${icon('undo')}<span>Annuler la dictée</span></button>
      ${clear ? `<button type="button" class="btn sm ghost clr" aria-label="Effacer le texte">${icon('trash')}</button>` : ''}
      <div class="interim" aria-live="polite"></div>`;
    const mic = $('.mic', box), undo = $('.undo-d', box), interim = $('.interim', box);
    if (!SR) { mic.disabled = true; mic.lastElementChild.textContent = 'Dictée indisponible'; }
    mic.onclick = () => {
      if (active && cur && cur.ta === ta) return Dict.stop();
      Dict.stop();
      cur = { ta, mic, undo, interim }; active = true;
      mic.classList.add('rec'); mic.lastElementChild.textContent = 'Arrêter';
      start();
    };
    undo.onclick = () => {
      if (last && last.ta === ta && ta.value.substr(last.start, last.text.length) === last.text) {
        ta.value = ta.value.slice(0, last.start) + ta.value.slice(last.start + last.text.length);
        ta.setSelectionRange(last.start, last.start);
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        toast('Dernière dictée retirée');
      } else toast('Rien à annuler');
      last = null; undo.disabled = true;
    };
    if (clear) $('.clr', box).onclick = async () => {
      if (!ta.value) return;
      if (await confirmBox('Effacer tout le texte ?', { ok: 'Effacer' })) { ta.value = ''; ta.dispatchEvent(new Event('input', { bubbles: true })); }
    };
  },
  stop() {
    active = false;
    if (rec) { const r = rec; rec = null; try { r.stop(); } catch {} }
    if (cur) {
      cur.mic.classList.remove('rec'); cur.mic.lastElementChild.textContent = 'Dicter';
      cur.interim.textContent = '';
    }
  },
};
document.addEventListener('sn:overlay-close', () => Dict.stop());
document.addEventListener('visibilitychange', () => { if (document.hidden) Dict.stop(); });
