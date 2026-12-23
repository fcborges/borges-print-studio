// Only cache the static offline message, never auth or personal project data.
const CACHE = "borges-studio-offline-v1";
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add("/offline.html")).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("borges-studio-offline-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || req.mode !== "navigate" || url.origin !== self.location.origin || url.search || url.pathname !== "/") return;
  event.respondWith(fetch(req).catch(async () => {
    return (await caches.match("/offline.html")) || Response.error();
  }));
});
