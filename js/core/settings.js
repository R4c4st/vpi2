/* Réglages de l'appareil (profil, apparence, préférences terrain) — stockés en localStorage */
const KEY = 'snapnote-settings';
const DEFAULTS = {
  // profil — repris sur les rapports
  author: '', title: '', company: '', phone: '', email: '', logo: '',
  // apparence
  theme: 'auto', fs: 1,
  // terrain
  openEditor: true, address: true, fingerDraw: false, numbers: true,
  // dessin
  width: 4, color: '#ff3b30', symSize: 70, recentSyms: [],
  // rapport
  perPage: 2, dateTime: true,
  // état
  onboarded: false, lastBackup: 0,
};

function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch {}
  if (!Object.keys(s).length) {
    // reprise des réglages de la version 3
    try {
      const old = JSON.parse(localStorage.getItem('sn3-settings') || 'null');
      if (old) for (const k of ['author', 'fs', 'width', 'color', 'symSize', 'perPage', 'dateTime', 'address', 'numbers', 'fingerDraw']) if (k in old) s[k] = old[k];
    } catch {}
  }
  return Object.assign({}, DEFAULTS, s);
}

export const SET = load();

export function saveSet(patch) {
  if (patch) Object.assign(SET, patch);
  try { localStorage.setItem(KEY, JSON.stringify(SET)); } catch {}
  applySet();
}

const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
export function applySet() {
  const theme = SET.theme === 'auto' ? (mq && mq.matches ? 'light' : 'dark') : SET.theme;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.setProperty('--fs-note', [14, 16, 19, 23][SET.fs] + 'px');
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = theme === 'light' ? '#ffffff' : '#0d1d3b';
}
if (mq) mq.addEventListener('change', applySet);
applySet();
