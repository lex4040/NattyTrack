/* ==========================================================================
   ICXNK Offline Service Worker (v16)
   Network-first with cache fallback for app code so updates arrive right away
   when online, while remaining 100% offline-capable in Airplane Mode on iPhone 13.
   ========================================================================== */

const CACHE_NAME = 'icxnk-offline-v16';

const CORE_ASSETS = [
  './',
  './index.html',
  './assets/index-DeSheIQg.js',
  './assets/index-G3rtVYiV.css',
  './assets/uncial-antiqua-latin-400-normal-DPalS0aZ.woff2',
  './assets/uncial-antiqua-latin-400-normal-WePRk9CT.woff',
  './assets/uncial-antiqua-latin-ext-400-normal-o5sM_o2v.woff',
  './assets/uncial-antiqua-latin-ext-400-normal-x8F_Eg6T.woff2',
  './manifest.json',
  './manifest.webmanifest',
  './favicon-32.png',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './icon.svg',
  './splash-iphone13-portrait-light.png',
  './splash-iphone13-portrait-dark.png',
  './splash-iphone13-landscape-light.png',
  './splash-iphone13-landscape-dark.png',
  './images/exercises/flat-db-bench-press.svg',
  './images/exercises/barbell-floor-press.svg',
  './images/exercises/barbell-bent-over-row.svg',
  './images/exercises/feet-elevated-deficit-push-ups.svg',
  './images/exercises/single-arm-db-row.svg',
  './images/exercises/side-lying-lateral-raise.svg',
  './images/exercises/db-skull-crushers.svg',
  './images/exercises/barbell-curl.svg',
  './images/exercises/floor-slider-leg-curl.svg',
  './images/exercises/db-leg-curl-on-bench.svg',
  './images/exercises/bulgarian-split-squat.svg',
  './images/exercises/barbell-rdl.svg',
  './images/exercises/barbell-squat.svg',
  './images/exercises/barbell-deadlift.svg',
  './images/exercises/heel-elevated-goblet-squat.svg',
  './images/exercises/heel-elevated-db-squat.svg',
  './images/exercises/reverse-nordic-curl.svg',
  './images/exercises/single-leg-standing-calf-raise.svg',
  './images/exercises/lying-bench-leg-raise.svg',
  './images/exercises/hanging-leg-raise.svg',
  './images/exercises/seated-db-shoulder-press.svg',
  './images/exercises/standing-barbell-ohp.svg',
  './images/exercises/flat-db-chest-flye.svg',
  './images/exercises/standing-lateral-raise.svg',
  './images/exercises/overhead-triceps-extension.svg',
  './images/exercises/close-grip-diamond-push-ups.svg',
  './images/exercises/wide-grip-barbell-row.svg',
  './images/exercises/chin-ups.svg',
  './images/exercises/dumbbell-pullover.svg',
  './images/exercises/bent-over-rear-delt-flye.svg',
  './images/exercises/db-concentration-curl.svg',
  './images/exercises/supine-bench-curl.svg',
  './images/exercises/db-hammer-curl.svg',
  './images/exercises/barbell-hip-thrust.svg',
  './images/exercises/db-reverse-lunges.svg',
  './images/exercises/single-leg-db-rdl.svg',
  './images/exercises/barbell-stiff-leg-deadlift.svg',
  './images/exercises/kettlebell-swings.svg',
  './images/exercises/weighted-crunch.svg',
  './images/exercises/kettlebell-halos.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isCodeOrDoc =
    event.request.mode === 'navigate' ||
    /\.(html|css|js|json|webmanifest)$/i.test(url.pathname) ||
    url.pathname.endsWith('/');

  if (isCodeOrDoc) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(event.request).then((cached) => cached || caches.match('./index.html'))
        )
    );
    return;
  }

  // Static SVGs, PNG icons, splash screens: cache-first for instant offline rendering
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);
    })
  );
});
