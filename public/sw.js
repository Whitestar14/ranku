/* Ranku's offline worker.
 *
 * Three jobs, each with its own cache:
 *   shell  — the document itself, so a cold offline launch has something to
 *            start from (the app then reads its boards from IndexedDB).
 *   assets — the hashed bundles, styles and fonts the document asks for.
 *   media  — posters from the two catalogues, so a board still shows artwork
 *            with no connection.
 *
 * Build output is content-hashed, so assets can be served from the cache
 * immediately and refreshed in the background. The document is network-first:
 * a new deployment must win as soon as the network is there. */

const VERSION = "v1";
const SHELL = `ranku-shell-${VERSION}`;
const ASSETS = `ranku-assets-${VERSION}`;
const MEDIA = `ranku-media-${VERSION}`;

const SHELL_URLS = [
  "/",
  "/site.webmanifest",
  "/favicon.svg",
  "/favicon-32.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];

/** How many posters stay available offline. */
const MEDIA_LIMIT = 240;

const POSTER_HOSTS = [/(^|\.)anilist\.co$/i, /(^|\.)myanimelist\.net$/i];

const offlineResponse = (status) =>
  new Response("", { status, statusText: "Offline" });

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      /* One missing icon must not fail the whole installation. */
      .then((cache) =>
        Promise.all(
          SHELL_URLS.map((url) => cache.add(url).catch(() => undefined)),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL, ASSETS, MEDIA]);
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => !keep.has(key)).map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

const isPoster = (url) => POSTER_HOSTS.some((host) => host.test(url.hostname));

const trim = async (cacheName, limit) => {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  const excess = keys.length - limit;
  for (let i = 0; i < excess; i += 1) await cache.delete(keys[i]);
};

const cacheFirst = async (request, cacheName, limit) => {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;

  try {
    const response = await fetch(request);
    /* Opaque responses are still worth storing: the browser only needs them
       for display, and a poster fetched without CORS cannot be read back. */
    if (response.ok || response.type === "opaque") {
      await cache.put(request, response.clone());
      if (limit) void trim(cacheName, limit);
    }
    return response;
  } catch {
    return offlineResponse(504);
  }
};

const staleWhileRevalidate = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);

  const network = fetch(request)
    .then((response) => {
      if (response.ok) void cache.put(request, response.clone());
      return response;
    })
    .catch(() => hit ?? offlineResponse(504));

  return hit ?? network;
};

const navigation = async (request) => {
  const cache = await caches.open(SHELL);
  try {
    const response = await fetch(request);
    if (response.ok) void cache.put("/", response.clone());
    return response;
  } catch {
    return (
      (await cache.match("/")) ??
      new Response("<h1>Offline</h1>", {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      })
    );
  }
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (request.mode === "navigate") {
      event.respondWith(navigation(request));
      return;
    }
    event.respondWith(staleWhileRevalidate(request, ASSETS));
    return;
  }

  if (request.destination === "image" && isPoster(url)) {
    event.respondWith(cacheFirst(request, MEDIA, MEDIA_LIMIT));
  }
});
