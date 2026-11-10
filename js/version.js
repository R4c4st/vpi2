/* Version de l'appli et mises à jour.
   À chaque publication : changer VERSION ici ET la constante VERSION de sw.js (mêmes valeurs). */
import { toast } from './core/ui.js';

export const VERSION = '4.0.0';
let registration = null;

function offerUpdate(worker) {
  toast('Une nouvelle version est prête', { ms: 20000, action: { label: 'Mettre à jour', fn: () => worker.postMessage('skip-waiting') } });
}

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  try {
    registration = await navigator.serviceWorker.register('sw.js');
    if (registration.waiting && hadController) offerUpdate(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const w = registration.installing; if (!w) return;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w); });
    });
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloading) { reloading = true; location.reload(); } });
  } catch (e) { console.warn('Service worker non installé', e); }
}

export async function checkForUpdate() {
  if (!registration) return 'Mises à jour indisponibles dans ce navigateur';
  if (!navigator.onLine) return 'Pas de réseau : impossible de vérifier';
  try {
    await registration.update();
    if (registration.installing || registration.waiting) return 'Mise à jour trouvée, elle arrive…';
    return 'SnapNote est à jour';
  } catch { return 'Vérification impossible pour le moment'; }
}
