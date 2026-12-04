// Service Worker — ورد القرآن
// الصدفة (App Shell): network-first مع رجوع للكاش. الكاش الديناميكي محدود الحجم.
const VERSION = 'v5';
const SHELL_CACHE = `wird-quran-${VERSION}`;
const RUNTIME_CACHE = `wird-quran-runtime-${VERSION}`;
const VIDEO_CACHE = 'wird-videos-v1';
const MAX_RUNTIME_ENTRIES = 80;
const KEEP = [SHELL_CACHE, RUNTIME_CACHE, VIDEO_CACHE];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        cache.addAll(['./', './index.html', './icon.svg', './manifest.webmanifest']).catch(() => undefined)
      )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // نحافظ على كاش محرك التسميع (يحمل كلمة tilawa) ونحذف كاشات الإصدارات القديمة
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k) && !k.includes('tilawa')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > max) await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // ملفات الصوت ونماذج الذكاء الاصطناعي الضخمة يديرها المحرك بكاش مخصص
  if (/\.(mp3|wasm|onnx|bin)$/i.test(url.pathname)) return;
  if (url.hostname.includes('tilawa.dev') || url.hostname.includes('everyayah.com')) return;

  const sameOrigin = url.origin === self.location.origin;

  // مقاطع التجويد المحفوظة داخل الموقع: الكاش أولًا لتعمل بدون نت بعد أول تشغيل
  if (sameOrigin && url.pathname.includes('/videos/') && url.pathname.endsWith('.mp4')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(VIDEO_CACHE);
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        try {
          return await fetch(req);
        } catch {
          return Response.error();
        }
      })()
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && (sameOrigin || url.hostname.includes('api.quran.com'))) {
          const copy = res.clone();
          const target = sameOrigin ? SHELL_CACHE : RUNTIME_CACHE;
          caches
            .open(target)
            .then((cache) => cache.put(req, copy))
            .then(() => (sameOrigin ? undefined : trim(RUNTIME_CACHE, MAX_RUNTIME_ENTRIES)))
            .catch(() => undefined);
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        // عند فتح الموقع بلا إنترنت نعيد الصفحة الرئيسية بدل خطأ المتصفح
        if (req.mode === 'navigate') return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
        return Response.error();
      })
  );
});
