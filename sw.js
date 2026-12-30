const prefix = "fridge-" + self.registration.scope + "-",
  cacheName = prefix + "5";
const files = [
  "./",
  "./index.html",
  "./app.css?v=5",
  "./app.js?v=5",
  "./config.js",
  "./core.js",
  "./store.js",
  "./supabase.js",
  "./manifest.webmanifest",
  "./icon192.png",
  "./icon512.png",
  "./icon180.png",
  "./pretendard-1.3.9.woff2",
].map((f) => new URL(f, self.registration.scope).href);
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(cacheName).then((c) => c.addAll(files))),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(prefix) && k !== cacheName)
            .map((k) => caches.delete(k)),
        ),
      ),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = event.request.url;
  if (event.request.method !== "GET" || !files.includes(url)) return;
  event.respondWith(
    fetch(event.request).catch(() =>
      caches.open(cacheName).then((c) => c.match(url)),
    ),
  );
});
