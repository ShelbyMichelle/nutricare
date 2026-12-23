/*
 * OfficialCare service worker: keeps pages, scripts, pictures and the food
 * table on this device so the tools open without a network.
 * It never stores any other /api/ answer, and nothing typed into a tool is
 * ever stored. The sign-in screens empty this cache.
 */
const CACHE = "officialcare-shell-v2";
const SHELL = ["/offline", "/manifest.webmanifest", "/brand/officialcare-icon-192.png"];
/** Reference data that may be kept offline (the Malawian Food Composition Table: no personal data). */
const OFFLINE_API = ["/api/foods/table"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL).catch(() => undefined)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

function networkFirst(request, navigate) {
  return fetch(request)
    .then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
      }
      return response;
    })
    .catch(async () => {
      const cached = await caches.match(request, { ignoreVary: true });
      if (cached) return cached;
      if (navigate) {
        const fallback = await caches.match("/offline");
        if (fallback) return fallback;
      }
      return new Response("Offline", { status: 503, statusText: "Offline" });
    });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) {
    if (OFFLINE_API.includes(url.pathname)) event.respondWith(networkFirst(request, false));
    return;
  }
  event.respondWith(networkFirst(request, request.mode === "navigate"));
});
