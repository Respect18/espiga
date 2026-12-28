// Guarda la app en el celular para que abra sin internet. Cambia la versión en cada publicación.
const V = 'espiga-6';
const FILES = ['./', 'index.html', 'style.css', 'core.js', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'img/dia.webp', 'img/noche.webp', 'img/reloj.webp', 'img/anotar.webp', 'img/cursos.webp', 'img/informe.webp', 'img/mes.webp', 'img/espiga.webp', 'img/mapa.webp', 'img/pin.webp', 'lib/leaflet.js', 'lib/leaflet.css', 'fonts/gabarito.woff2', 'fonts/figtree.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('espiga-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => caches.match('index.html'))));
});
