const CACHE_NAME = 'wird-quran-v4';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(['./', './index.html', './icon.svg', './manifest.webmanifest']).catch(() => undefined)
      )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME && !k.includes('tilawa')).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // استثناء ملفات الصوت ونماذج الذكاء الاصطناعي الضخمة (يديرها المحرك بكاش مخصص)
  if (/\.(mp3|wasm|onnx|bin)$/i.test(url.pathname)) return;
  if (url.hostname.includes('tilawa.dev') || url.hostname.includes('everyayah.com')) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && (url.origin === self.location.origin || url.hostname.includes('api.quran.com'))) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined);
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
