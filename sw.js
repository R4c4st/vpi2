/* SnapNote — service worker : l'appli complète est disponible hors connexion.
   À chaque publication, changer VERSION (même valeur que js/version.js) : c'est ce qui
   déclenche la proposition de mise à jour sur les appareils. */
const VERSION = '4.0.0';
const CACHE = 'snapnote-' + VERSION;
const FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/app.css",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./js/main.js",
  "./js/version.js",
  "./js/core/catalog.js",
  "./js/core/db.js",
  "./js/core/dictation.js",
  "./js/core/images.js",
  "./js/core/media.js",
  "./js/core/model.js",
  "./js/core/nav.js",
  "./js/core/settings.js",
  "./js/core/ui.js",
  "./js/core/util.js",
  "./js/data/demo.js",
  "./js/data/symbols.js",
  "./js/data/templates.js",
  "./js/draw/render.js",
  "./js/export/exports.js",
  "./js/export/pdf.js",
  "./js/export/report.js",
  "./js/export/zip.js",
  "./js/views/editor.js",
  "./js/views/forms.js",
  "./js/views/home.js",
  "./js/views/project.js",
  "./js/views/settings.js"
];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('snapnote-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// La nouvelle version ne prend la main que lorsque l'utilisateur l'accepte
self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // ex. géocodage : réseau direct
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
  );
});
