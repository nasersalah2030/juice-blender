/* عصير حربي — service worker
   نسخة الكاش متغيّرة مع رقم البناء، والتنقّل بيجيب الشبكة الأول
   عشان أي نشر جديد يبان على طول (GitHub Pages بيعمل كاش ١٠ دقايق). */
const VERSION = 'v55';
const PREFIX = 'asir-harby-';
const CACHE = PREFIX + VERSION;
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js?v=43';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  THREE_URL,
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        Promise.all(
          SHELL.map((u) =>
            c.add(u).catch((err) => {
              // بنقول أي ملف فشل بالاسم بدل ما يعدّي في صمت
              console.warn('[sw] precache failed:', u, err && err.message);
              return null;
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      // الكاش مشترك على مستوى الدومين كله، فبنلمس كاشات تطبيقنا بس
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(PREFIX) && k !== CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isThree = req.url.split('?')[0] === THREE_URL.split('?')[0];

  if (!sameOrigin && !isThree) return;

  // التنقّل: الشبكة الأول، والكاش لو مفيش نت
  if (req.mode === 'navigate') {
    e.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req, { cache: 'no-store' });
          const c = await caches.open(CACHE);
          c.put('./index.html', fresh.clone());
          return fresh;
        } catch (err) {
          const cached = (await caches.match('./index.html')) || (await caches.match('./'));
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  // ملفات ثابتة: الكاش الأول مع تحديث في الخلفية
  e.respondWith(
    (async () => {
      const cached = await caches.match(req);
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => null);
      return cached || (await network) || Response.error();
    })()
  );
});
