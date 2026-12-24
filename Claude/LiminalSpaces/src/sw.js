// Garde le jeu en cache apres la premiere visite. VERSION et FICHIERS sont remplis par construire.mjs.
const VERSION = '__VERSION__', FICHIERS = __FICHIERS__;
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hors-saison-') && k !== VERSION).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.open(VERSION).then(c => c.match(e.request)).then(r => r || fetch(e.request))); });
