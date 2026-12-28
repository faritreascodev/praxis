/* global version, shell */
const prefix = "praxis-shell-";
const nameOfCache = prefix + version;
const files = new Set(shell);
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(nameOfCache)
      .then((cache) =>
        cache.addAll(
          shell.map(
            (path) =>
              new Request(path, { cache: "reload", credentials: "omit" }),
          ),
        ),
      ),
  );
});
// Let existing clients finish on their original build before activating an update.
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(prefix) && name !== nameOfCache)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !files.has(url.pathname)
  )
    return;
  if (url.pathname === "/" && e.request.mode !== "navigate") return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(nameOfCache);
      return (
        (await cache.match(url.pathname, { ignoreVary: true })) ||
        fetch(e.request)
      );
    })(),
  );
});
