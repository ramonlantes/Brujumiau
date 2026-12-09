// The asset version is updated by scripts/build.py.
const CACHE_VERSION = '81c299e8d3212d98';
const prefix = 'brujumiau-room:' + self.registration.scope + ':';
const cacheName = prefix + CACHE_VERSION;
const files = [
  'mascota.html',
  'mascota.css',
  'mascota.webmanifest',
  'src/mascota.mjs',
  'src/mascota-audio.mjs',
  'src/mascota-preguntas.mjs',
  'src/mascota-estado.mjs',
  'src/mascota-preferencias.mjs',
  'src/locomocion.mjs',
  'src/rig.mjs',
  'src/secuencias.mjs',
  'assets/character/extracted/pose-stand-side.png',
  'assets/character/extracted/pose-stand-quarter.png',
  'assets/character/extracted/pose-stand-front.png',
  'assets/app/brujumiau-192.png',
  'assets/app/brujumiau-512.png',
  'assets/sleep.webp',
  'assets/feed-0.webp',
  'assets/feed-1.webp',
  'assets/feed-2.webp',
  'assets/feed-3.webp',
  'assets/feed-4.webp',
  'assets/feed-5.webp'
];

const urls = new Set(files.map(path => new URL(path, self.registration.scope).href));
const entrance = new URL('mascota.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(
    Array.from(urls, url => new Request(url, { cache: 'reload' }))
  )));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // Query parameters on the room URL do not change the static app shell.
  if (event.request.mode === 'navigate') url.search = '';
  const key = url.href;
  if (!urls.has(key) || (event.request.mode === 'navigate' && key !== entrance)) return;
  event.respondWith(caches.open(cacheName).then(async cache =>
    (await cache.match(key)) || fetch(event.request)));
});
