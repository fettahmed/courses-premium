/* La version est écrite par outils/publier.sh. Tout fichier de l'appli doit être dans FICHIERS, sinon il manque hors réseau. */
const VERSION = 'courses-premium-v6db66a2988';
const FICHIERS = ['./', 'index.html', 'style.css', 'exemples.js', 'logique.js', 'lexique.js', 'dictee.js', 'app.js', 'manifest.webmanifest', 'icone-180.png', 'icone-192.png', 'icone-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
/* Le cache est commun à toutes les applis du compte : n'effacer que les siens. */
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('courses-premium-v') && n !== VERSION).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
