const CACHE = "expenses-v10";
const SHELL = ["./", "./index.html", "./styles.css", "./app.js", "./manifest.webmanifest"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  // /api — данные: всегда из сети и никогда не в кэш (иначе закэшированный 401 блокирует список)
  if (url.pathname.startsWith("/api/")) return;
  // Сеть-первая: свежая страница и ассеты при каждом запуске, офлайн — из кэша
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok && e.request.method === "GET" && url.origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
