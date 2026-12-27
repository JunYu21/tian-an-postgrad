/* 题岸的轻量外壳缓存：只缓存同源静态资源，不缓存 /api 数据，也不提供离线问答。 */
const CACHE = 'tianan-static-v1';
const CORE = ['/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js') return;

  // 页面导航始终走网络，确保发布新版本后立即拿到新的入口 HTML。
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request));
    return;
  }

  // Vite 生成的文件名带内容哈希，可以放心做缓存优先。
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((response) => {
            if (response.ok) cache.put(request, response.clone()).catch(() => undefined);
            return response;
          });
        }),
      ),
    );
    return;
  }

  if (CORE.includes(url.pathname)) {
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        fetch(request)
          .then((response) => {
            if (response.ok) cache.put(request, response.clone()).catch(() => undefined);
            return response;
          })
          .catch(() => cache.match(request).then((cached) => cached || Response.error())),
      ),
    );
  }
});
