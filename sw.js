/* lexio · service worker v4
   Стратегия против «залипания» старых версий:
   — страница (index.html) грузится СНАЧАЛА из сети, кэш — только офлайн-запас;
   — при установке файлы качаются в обход HTTP-кэша (cache:'reload');
   — остальные файлы (фото, иконки) — из кэша для скорости. */
const VERSION = 'lexio-v5';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/hero.jpg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-180.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION)
      .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;

  const isPage = e.request.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/');
  if (isPage){
    /* Сеть в приоритете: свежая версия всегда, кэш — только без интернета */
    e.respondWith(
      fetch(new Request(e.request, { cache: 'no-store' }))
        .then(resp => {
          const copy = resp.clone();
          caches.open(VERSION).then(c => c.put('./index.html', copy));
          return resp;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(resp => {
        const copy = resp.clone();
        caches.open(VERSION).then(c => c.put(e.request, copy));
        return resp;
      }).catch(() => undefined);
    })
  );
});
