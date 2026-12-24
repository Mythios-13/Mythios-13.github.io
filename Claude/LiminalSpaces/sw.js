// Garde le jeu en cache apres la premiere visite. VERSION et FICHIERS sont remplis par construire.mjs.
const VERSION = 'hors-saison-fb7780c33873', FICHIERS = ["./","dist/donnees-00.js","dist/donnees-01.js","dist/donnees-02.js","dist/donnees-03.js","dist/donnees-04.js","dist/donnees-05.js","dist/donnees-06.js","dist/donnees-07.js","dist/donnees-08.js","dist/donnees-09.js","dist/donnees-10.js","dist/donnees-11.js","dist/donnees-12.js","dist/donnees-13.js","dist/donnees-14.js","dist/jeu.js","index.html"];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hors-saison-') && k !== VERSION).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.open(VERSION).then(c => c.match(e.request)).then(r => r || fetch(e.request))); });
