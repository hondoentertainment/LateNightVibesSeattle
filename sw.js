/**
 * Late Night Vibes — Service Worker
 * Caches static assets and venue data for offline use.
 *
 * Caching strategies:
 * - Static assets (HTML, CSS, JS, images): precached on install, then cache-first.
 * - City CSV data (data/*.csv): lazily cached on first visit using a network-first
 *   strategy. Only seattle.csv (the default city) is precached. Other city CSVs are
 *   fetched from the network on demand and cached for offline use, avoiding the
 *   bandwidth cost of precaching all 31 cities for users who only visit 1-2.
 */
const CACHE_NAME = "lnv-v8";

const PRECACHE_URLS = [
  "/",
  "/index.html",
  "/recommend.html",
  "/planner.html",
  "/neighborhoods.html",
  "/last-call.html",
  "/last-call.css",
  "/last-call.js",
  "/lib/last-call.js",
  "/styles.css",
  "/recommend.css",
  "/planner.css",
  "/neighborhoods.css",
  "/admin.css",
  "/app.js",
  "/recommend.js",
  "/planner.js",
  "/neighborhoods.js",
  "/lib/core.js",
  "/lib/user-preferences.js",
  "/lib/events.js",
  "/lib/geo.js",
  "/lib/features.js",
  "/lib/crawl-history.js",
  "/lib/storage-manager.js",
  "/lib/favorites-backup.js",
  "/lib/share-plan.js",
  "/config.js",
  "/lib/cities.js",
  "/lib/detail-drawer.js",
  "/lib/mobile-haptics.js",
  "/lib/mood-match.js",
  "/lib/safe-night.js",
  "/lib/shared-nav.js",
  "/lib/squad-sync.js",
  "/lib/vibe-check.js",
  "/venue-photos.js",
  "/vibe-check-ui.js",
  "/vibe-check.css",
  "/cities.html",
  "/mood.html",
  "/mood.css",
  "/mood.js",
  "/replay.html",
  "/replay.css",
  "/replay.js",
  "/safety.html",
  "/safety.css",
  "/safety.js",
  "/squad.html",
  "/squad.css",
  "/squad.js",
  "/submit.html",
  "/submit.css",
  "/submit.js",
  "/manifest.json",
  "/og-image.png",
  "/splash/splash-1170x2532.png",
  "/splash/splash-750x1334.png",
  "/data/seattle.csv",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        PRECACHE_URLS.map((url) => cache.add(url).catch(() => {}))
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);

  if (url.origin !== self.location.origin) return;

  const isCSV = url.pathname.endsWith(".csv");

  // Network-first strategy for city CSVs: fetch fresh data when online,
  // fall back to cache when offline. Lazily caches each city on first visit.
  if (isCSV) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((res) => {
          if (
            res.ok &&
            (url.pathname.endsWith(".html") ||
              url.pathname.endsWith(".js") ||
              url.pathname.endsWith(".css") ||
              url.pathname.endsWith(".png") ||
              url.pathname.endsWith(".json"))
          ) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
