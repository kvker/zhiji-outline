/* 采荷笔记 PWA Service Worker：仅缓存应用外壳，笔记数据在 IndexedDB / WebDAV */
const CACHE = 'caihe-shell-v1';
const CORE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-512-maskable.png',
  '/icons/apple-touch-icon.png',
];

async function precacheShell() {
  const cache = await caches.open(CACHE);
  await cache.addAll(CORE);
  try {
    // 缓存当前构建产物（带 hash 的 JS/CSS），保证离线能打开
    const res = await fetch('/index.html', { cache: 'no-store' });
    if (res.ok) {
      const html = await res.text();
      const urls = new Set();
      const re = /(?:src|href)="\.?\/?(assets\/[^"']+)"/g;
      let m;
      while ((m = re.exec(html))) {
        if (m[1]) urls.add('/' + m[1]);
      }
      if (urls.size > 0) {
        await cache.addAll([...urls]).catch(() => {});
      }
    }
  } catch {
    // 首次安装网络失败时仍可由运行时缓存补齐
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('authorization')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // 不缓存任何 WebDAV 同步请求/数据
  if (
    url.pathname.startsWith('/dav') ||
    url.pathname.endsWith('note-data.json') ||
    url.pathname.includes('webdav') ||
    url.pathname.includes('_caihe_test_')
  ) {
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          if (res.ok) caches.open(CACHE).then((c) => c.put('/index.html', copy)).catch(() => {});
          return res;
        })
        .catch(async () => {
          const cached = await caches.match('/index.html');
          if (cached) return cached;
          const root = await caches.match('/');
          return root || new Response('离线中，请检查网络', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/samples/') )) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
