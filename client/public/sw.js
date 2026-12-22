/* Moodly Service Worker: офлайн-просмотр, кэш оболочки и Web Push */
const VERSION = 'moodly-v5';
// SW лежит в корне приложения: на GitHub Pages проекта это /<repo>/sw.js,
// поэтому базовый путь считаем от собственного адреса ('/moodly/' или '/').
const BASE = new URL('./', self.location.href).pathname;
const INDEX = `${BASE}index.html`;
const ICON = `${BASE}icons/icon-192.png`;
const SHELL = [
  BASE,
  INDEX,
  `${BASE}manifest.webmanifest`,
  `${BASE}favicon.svg`,
  `${BASE}icons/icon-192.png`,
  `${BASE}icons/icon-512.png`,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

function isFontHost(url) {
  return url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
}

function offlineJson() {
  return new Response(
    JSON.stringify({ error: 'Нет сети, а сохранённых данных для этого экрана пока нет.' }),
    { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
  );
}

async function networkFirstApi(request) {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    return offlineJson();
  }
}

async function networkFirstPage(request) {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(INDEX, response.clone());
    return response;
  } catch (error) {
    return (await cache.match(INDEX)) || (await cache.match(BASE)) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Шрифты Google — кэшируем, чтобы интерфейс оставался привычным и офлайн
  if (url.origin !== self.location.origin) {
    if (isFontHost(url)) event.respondWith(staleWhileRevalidate(request));
    return;
  }

  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirstApi(request));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (url.pathname.startsWith(`${BASE}assets/`)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (
    url.pathname.startsWith(`${BASE}icons/`) ||
    url.pathname === `${BASE}favicon.svg` ||
    url.pathname === `${BASE}manifest.webmanifest` ||
    url.pathname === `${BASE}sw.js`
  ) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(staleWhileRevalidate(request));
});

/** Превращает путь из push-данных ('/checkin') в URL с учётом подпути приложения. */
function resolveAppUrl(path) {
  const raw = path || '/';
  if (/^https?:\/\//i.test(raw)) return raw;
  return new URL(String(raw).replace(/^\//, ''), new URL(BASE, self.location.origin)).href;
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (error) {
    data = { title: 'Moodly', body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'Moodly';
  const options = {
    body: data.body || 'Удели 10 секунд себе — как ты сегодня?',
    icon: ICON,
    badge: ICON,
    tag: data.tag || 'moodly-daily',
    renotify: false,
    data: { url: data.url || '/checkin' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = resolveAppUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          if ('navigate' in client) client.navigate(targetUrl).catch(() => undefined);
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return undefined;
    })
  );
});
