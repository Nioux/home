const CACHE_NAME = "inioux-index5-v1";
const CACHE_PREFIX = "inioux-index5-";
const APP_DOCUMENT_URL = new URL("./index5.html", self.location.href).href;
const APP_SHELL_FILES = [
  "./index5.html",
  "./index5.css",
  "./index5.js",
  "./index5-data.js",
  "./index5.webmanifest",
  "./favicon-32x32.png",
  "./apple-touch-icon.png",
  "./android-chrome-192x192.png",
  "./android-chrome-512x512.png"
];
const NETWORK_FIRST_URLS = new Set(
  APP_SHELL_FILES.map(path => new URL(path, self.location.href).href)
);

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(cacheNames => Promise.all(
        cacheNames
          .filter(cacheName => cacheName.startsWith(CACHE_PREFIX) && cacheName !== CACHE_NAME)
          .map(cacheName => caches.delete(cacheName))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", event => {
  if (event.data?.type !== "CACHE_BOOKMARK_ASSETS" || !Array.isArray(event.data.urls)) return;

  const scopePath = new URL(self.registration.scope).pathname;
  const assetUrls = [...new Set(event.data.urls.filter(url => typeof url === "string"))]
    .map(url => new URL(url, self.location.href))
    .filter(url => url.origin === self.location.origin && url.pathname.startsWith(scopePath))
    .map(url => url.href);

  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cachedUrls = new Set((await cache.keys()).map(request => request.url));
    const missingUrls = assetUrls.filter(url => !cachedUrls.has(url));

    for (let offset = 0; offset < missingUrls.length; offset += 24) {
      const results = await Promise.allSettled(
        missingUrls.slice(offset, offset + 24).map(async url => {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`Could not cache ${url} (${response.status}).`);
          await cache.put(url, response);
        })
      );

      for (const result of results) {
        if (result.status === "rejected") console.error("Bookmark asset cache failed.", result.reason);
      }
    }
  })());
});

const cacheSuccessfulResponse = async (request, response) => {
  if (response.ok && response.type === "basic") {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    } catch (error) {
      console.error("Failed to cache response.", error);
    }
  }
  return response;
};

const networkFirst = async request => {
  let response;
  try {
    response = await fetch(request);
  } catch (error) {
    const cached = await caches.match(request)
      || await caches.match(APP_DOCUMENT_URL);
    if (cached) return cached;
    throw error;
  }
  return cacheSuccessfulResponse(request, response);
};

const cacheFirst = async request => {
  const cached = await caches.match(request);
  if (cached) return cached;
  return cacheSuccessfulResponse(request, await fetch(request));
};

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    request.mode === "navigate" || NETWORK_FIRST_URLS.has(request.url)
      ? networkFirst(request)
      : cacheFirst(request)
  );
});
