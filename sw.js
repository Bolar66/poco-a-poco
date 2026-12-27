// Offline-tuki ja päivittäinen muistutus.
// Rivit VERSION ja FILES päivittää tools/build-sw.mjs. Aja se aina ennen julkaisua.
const VERSION = 'a98cc77c9f55';
const FILES = ["index.html","manifest.webmanifest","css/app.css","js/app.js","js/audio.js","js/check.js","js/data/cities.js","js/data/phrases.js","js/data/spain.js","js/data/verbs.js","js/data/words.js","js/dates.js","js/device.js","js/dom.js","js/exercises.js","js/geometry.js","js/landmarks.js","js/learn.js","js/map.js","js/parts.js","js/placement.js","js/postcard.js","js/reward.js","js/session.js","js/speech-list.js","js/store.js","js/test-view.js","js/tile.js","js/views.js","js/world.js","fonts/alegreya-sans-latin-400-normal.woff2","fonts/alegreya-sans-latin-500-normal.woff2","fonts/alegreya-sans-latin-700-normal.woff2","fonts/alegreya-sans-latin-800-normal.woff2","fonts/sansita-latin-700-normal.woff2","fonts/sansita-latin-800-normal.woff2","icons/badge-96.png","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","img/cities/barcelona.svg","img/cities/bilbao.svg","img/cities/cadiz.svg","img/cities/cartagena.svg","img/cities/cordoba.svg","img/cities/granada.svg","img/cities/logrono.svg","img/cities/madrid.svg","img/cities/merida.svg","img/cities/oviedo.svg","img/cities/palma.svg","img/cities/pamplona.svg","img/cities/salamanca.svg","img/cities/sansebastian.svg","img/cities/santander.svg","img/cities/santiago.svg","img/cities/sevilla.svg","img/cities/tenerife.svg","img/cities/toledo.svg","img/cities/valencia.svg","img/cities/zaragoza.svg","audio/index.json"];

const APP = `pocoapoco-app-${VERSION}`;
const AUDIO = 'pocoapoco-audio';
const STATUS = 'pocoapoco-tila';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

// Saman osoitteen alla voi olla muitakin projekteja, joten vain omat välimuistit siivotaan.
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('pocoapoco-app-') && k !== APP) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    e.respondWith(caches.match(new URL('index.html', self.registration.scope).href, { cacheName: APP }).then((r) => r || fetch(request)));
  } else if (url.pathname.endsWith('.mp3')) {
    e.respondWith(audio(request));
  } else {
    e.respondWith(caches.match(request, { cacheName: APP }).then((r) => r || fetch(request)));
  }
});

async function audio(request) {
  const cache = await caches.open(AUDIO);
  let res = await cache.match(request.url);
  if (!res) {
    res = await fetch(request.url);
    if (res.status !== 200) return res;
    await cache.put(request.url, res.clone());
  }
  // Mediasoitin pyytää tiedostoa usein osissa.
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '');
  if (!range) return res;
  const buf = await res.arrayBuffer();
  const from = Number(range[1]);
  const to = Math.min(range[2] ? Number(range[2]) : buf.byteLength - 1, buf.byteLength - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buf.byteLength}` } });
  return new Response(buf.slice(from, to + 1), { status: 206, headers: {
    'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Length': String(to - from + 1), 'Content-Range': `bytes ${from}-${to}/${buf.byteLength}`,
  } });
}

self.addEventListener('periodicsync', (e) => {
  if (e.tag === 'pocoapoco-muistutus') e.waitUntil(remind());
});

async function remind() {
  const res = await (await caches.open(STATUS)).match('tila.json');
  if (!res) return;
  const s = await res.json();
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (!s.remind || s.last === day || d.getHours() < 9 || d.getHours() >= 22) return;
  await self.registration.showNotification('Poco a poco', {
    body: s.count > 1 ? `${s.count} päivän putki odottaa jatkoa. Yksi harjoitus riittää.` : 'Tämän päivän laatta puuttuu vielä. Yksi harjoitus riittää.',
    icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: 'muistutus', lang: 'fi',
  });
}

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    return open ? open.focus() : self.clients.openWindow('./');
  })());
});
