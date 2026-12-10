// Uplace как приложение (PWA): быстрая загрузка, экран «Нет связи».
// По образцу проекта Манзи. Данные (объявления, чаты, брони) всегда берутся из сети, не из кэша.
const VERSION = 'v11'; // = SW_VERSION в src/lib/pwa.ts — увеличивать при изменении этого файла
const STATIC = `solnce-static-${VERSION}`;
// подпапка сайта (на GitHub Pages — /<репозиторий>/), берём из области действия воркера
const BASE = new URL(self.registration.scope).pathname; // файлы сборки /_next/static и иконки: под одним именем не меняются

// Картинка справа в уведомлении — Капи по виду события (значок приложения и так слева).
// Без картинки Chrome на Android рисует кружок с буквой адреса сайта.
const PUSH_POSE = {
  radar_new: 'found', radar_dates: 'found', radar_price: 'discount', demand: 'search', offer: 'discount',
  message: 'phone', booking_new: 'deal', booking_confirmed: 'success', booking_cancelled: 'empty',
  trip_reminder: 'beach', moderation: 'verify', review: 'hooray',
};
const pushIcon = (tag) => `${BASE}icons/push/${PUSH_POSE[String(tag || '').split(':')[0]] || 'happy'}.png`;

const OFFLINE_HTML = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Нет связи</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FAF7F2;color:#0A2F35;font:16px/1.5 system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}
h1{font:700 24px Georgia,serif;margin:16px 0 8px}p{margin:0;color:#5C7276}
button{margin-top:22px;padding:14px 28px;border:0;border-radius:999px;background:#F4603F;color:#fff;font:700 16px system-ui;box-shadow:0 5px 0 #C4532F}</style></head>
<body><div><img src="${BASE}icons/icon-192.png" width="72" height="72" alt="" style="border-radius:18px"><h1>Нет связи с интернетом</h1><p>Проверьте интернет и попробуйте ещё раз.</p>
<button onclick="location.reload()">Обновить</button></div></body></html>`;

self.addEventListener('install', (event) => {
  // иконка нужна экрану «Нет связи» — кладём её в кэш сразу
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll([`${BASE}icons/icon-192.png`])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('solnce-') && key !== STATIC) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Страницы: всегда свежие из сети; без сети — понятный экран «Нет связи»
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
    return;
  }

  // Файлы сборки, иконки и позы Капи: из кэша, иначе из сети.
  // Заменили картинку Капи под тем же именем — увеличьте VERSION, чтобы телефоны скачали новую
  if (url.origin === self.location.origin && (url.pathname.startsWith(`${BASE}_next/static/`) || url.pathname.startsWith(`${BASE}icons/`) || url.pathname.startsWith(`${BASE}kapi/`))) {
    event.respondWith(
      (async () => {
        const hit = await caches.match(req, { cacheName: STATIC });
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) {
          const copy = res.clone();
          caches.open(STATIC).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })(),
    );
    return;
  }

  // Всё остальное (фото объектов, карта, API) — напрямую в сеть.
  // Фото с чужого сервера без CORS кэш считает «непрозрачными» и учитывает как мегабайты каждое,
  // поэтому их не кэшируем. Когда фото будут в своём хранилище с CORS — можно добавить кэш, как в Манзи.
});

// Пуши (уведомления) — только для установленного приложения и включённых уведомлений.
// Шлёт функция push-send: { title, body, url, tag }
self.addEventListener('push', (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch {
    d = { title: 'Uplace', body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(d.title || 'Uplace', {
      body: d.body || '',
      icon: pushIcon(d.tag),
      // значок в строке состояния Android — только белый силуэт на прозрачном фоне, иначе будет белый квадрат
      badge: `${BASE}icons/badge-96.png`,
      tag: d.tag || undefined,
      renotify: !!d.tag,
      lang: 'ru',
      data: { url: d.url || '/', id: d.id },
    }),
  );
});

// Нажали на уведомление — открываем нужный экран (или переключаемся на открытое окно)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.url) || '/';
  const target = new URL(path.replace(/^\//, ''), self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin && 'focus' in w) {
          await w.focus();
          if ('navigate' in w) return w.navigate(target);
          return;
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});
