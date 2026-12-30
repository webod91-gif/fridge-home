const prefix = "fridge-" + self.registration.scope + "-",
  cacheName = prefix + "6";
const files = [
  "./",
  "./index.html",
  "./app.css?v=6",
  "./app.js?v=6",
  "./config.js?v=6",
  "./core.js?v=6",
  "./store.js?v=6",
  "./supabase.js?v=6",
  "./manifest.webmanifest",
  "./icon192.png",
  "./icon512.png",
  "./icon180.png",
  "./pretendard-1.3.9.woff2",
].map((f) => new URL(f, self.registration.scope).href);
// Only the public app shell is cached. OAuth, inventory and other apps bypass it.
const home = new URL("./", self.registration.scope).href;
const shell = new URL("./index.html", home).href;
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      const assets = files.filter((url) => url !== home && url !== shell);
      await cache.addAll(
        assets.map((url) => new Request(url, { cache: "reload" })),
      );
      const response = await fetch(shell, { cache: "reload" });
      const html = await response.clone().text();
      if (
        !response.ok ||
        !html.includes("app.js?v=6") ||
        !html.includes("app.css?v=6")
      )
        throw Error("배포 갱신 중");
      await cache.put(shell, response);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(prefix) && k !== cacheName)
          .map((k) => caches.delete(k)),
      );
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const recovery = url.href.startsWith(shell + "?recover=");
  const navigation =
    request.mode === "navigate" &&
    [home, shell].includes(url.origin + url.pathname);
  if (!navigation && !files.includes(url.href)) return;
  event.respondWith(
    (async () => {
      const key = navigation ? shell : url.href;
      const saved = await caches.match(key, { cacheName }).catch(() => null);
      if (saved && !recovery) return saved;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      try {
        const response = await fetch(request, {
          signal: controller.signal,
          cache: "reload",
        });
        if (response.ok) return response;
        if (!navigation) return response;
      } catch (error) {
        if (!navigation) throw error;
      } finally {
        clearTimeout(timeout);
      }
      return (
        saved ||
        new Response(
          '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>냉장고를 부탁해</title><body style="font:18px system-ui;padding:12vh 7%"><h2>냉장고를 열 수 없어요</h2><p>인터넷 연결을 확인해 주세요.</p><a href="./index.html?recover=6">다시 열기</a></body></html>',
          {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        )
      );
    })(),
  );
});
