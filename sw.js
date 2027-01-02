// VERSION과 ASSETS는 qa/build.py가 채운다. 직접 고치지 않는다.
const VERSION = "1.13.0";
const ASSETS = {
  "./index.html": "sha256-Elf4qKZZQ8IaaTcdRCRbJvWFSG+kqjb6PQzVe3SmvTY=",
  "./manifest.webmanifest": "sha256-VMDeR4KQ7BurbJY2Uch4Tc0Oo/4764JaJQpXFmVs6/8=",
  "./app.css?v=1.13.0": "sha256-KGLF/2Veqa2VLnQ4/Zc8CQtPKa7bIJbG6FmjSY/pVO8=",
  "./config.js?v=1.13.0": "sha256-HVi8WVpZlu6LgU124iiCPaJQhNanTVBROsbrygy7mJo=",
  "./supabase.js?v=1.13.0": "sha256-TsO36HseQcOxHmL/OloGa7jzXMGKnwbql+A+1YlSt4I=",
  "./core.js?v=1.13.0": "sha256-1nPcfDES6Dx2rTuPV3bJfDc7zOy98FQBtA96jECi1LQ=",
  "./store.js?v=1.13.0": "sha256-QfBf1tPFC3HDnlUyTdVQtFAJ4YUNRSptm21XUnqtYJs=",
  "./app.js?v=1.13.0": "sha256-jt5Q3tT2SCacKWQp6KM0OzWs6WLbngm/rBSlTErRSJI="
};
const prefix = "fridge-" + self.registration.scope + "-",
  cacheName = prefix + VERSION;
const files = Object.keys(ASSETS).map(
  (f) => new URL(f, self.registration.scope).href,
);
// Only the public app shell is cached. OAuth, inventory and other apps bypass it.
const home = new URL("./", self.registration.scope).href;
const shell = new URL("./index.html", home).href;
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      // 한 파일이라도 이번 버전과 다르면 설치를 멈추고 쓰던 버전을 유지한다
      await cache.addAll(
        Object.entries(ASSETS).map(
          ([file, integrity]) =>
            new Request(new URL(file, home), { cache: "reload", integrity }),
        ),
      );
      // 1.9.1 이전 화면에는 새 버전 안내가 없으므로 그때만 바로 바꾼다
      const old = (await caches.keys())
        .filter((k) => k.startsWith(prefix))
        .some((k) => /^\d+$/.test(k.slice(prefix.length)));
      if (old) await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data === "go") self.skipWaiting();
});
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
          '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>냉장고를 부탁해</title><body style="font:18px system-ui;padding:12vh 7%"><h2>냉장고를 열 수 없어요</h2><p>인터넷 연결을 확인해 주세요.</p><a href="./">다시 열기</a></body></html>',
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
