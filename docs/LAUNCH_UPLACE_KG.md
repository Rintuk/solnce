# Переезд на uplace.kg

Решение 10 декабря 2026: **uplace.kg — единственный боевой адрес сайта.**
`solnce.pages.dev` остаётся адресом для разработки и проверки веток, и поисковики его не индексируют.
На старте сервис **полностью бесплатный** (решение 10 декабря 2026) — набираем аудиторию; платное включаем позже.
Хостинг прежний: Cloudflare Pages (проект `solnce`) и Supabase. Переезд меняет только адрес.

Пометки: ✅ сделано · 👤 делает владелец (пароли, ключи, оплата) · 🤖 делает Claude.

---

## 0. Уже подготовлено в коде ✅

- `BRAND.siteUrl = 'https://uplace.kg'` в `apps/web/src/lib/brand.ts` — адрес сайта задаётся в одном месте.
- Для поисковиков и мессенджеров:
  - `metadataBase`, адрес-оригинал (canonical) и превью ссылки (Open Graph, картинка `public/og.jpg` 1200×630);
  - `robots.txt` (закрыты кабинеты и админка) и `sitemap.xml`.
- `_headers`: на `solnce.pages.dev` и адресах веток стоит `X-Robots-Tag: noindex` — они не попадут в поиск вместо uplace.kg.
- Пример QR на странице купонов и адрес по умолчанию для пушей (`push-send`) ведут на uplace.kg.
- Вход через почту и Google, ссылки купонов и пуши берут адрес из браузера, поэтому работают на любом домене без правок.

## 1. Домен ✅ (18.12.2026)

1. Дождаться регистрации uplace.kg. Регистрационные данные проверить сразу: владелец — вы, почта — ваша.
2. Cloudflare → **Add a site** → `uplace.kg`, тариф Free. Cloudflare выдаст два адреса серверов имён (NS).
3. У регистратора .kg заменить NS на адреса из Cloudflare. Обычно это занимает от нескольких часов до суток.
4. Cloudflare → Workers & Pages → `solnce` → **Custom domains**:
   - добавить `uplace.kg`;
   - добавить `www.uplace.kg`;
   - www перенаправить на uplace.kg: Rules → Redirect Rules, код 301.
5. SSL/TLS: режим **Full (strict)**, включить «Always Use HTTPS».

> ✅ 18.12: зона активна, uplace.kg и www привязаны к Pages, Always Use HTTPS включён, www → uplace.kg (301, путь и параметры сохраняются). Проверено: https://uplace.kg — 200 без noindex, http → https. Режим SSL — Full (автоматический), для Pages этого достаточно.

## 2. Вход и база (Supabase) 👤 + 🤖

1. Authentication → URL Configuration:
   - ✅ **Site URL** = `https://uplace.kg` (18.12);
   - ✅ **Redirect URLs**: добавлен `https://uplace.kg/**`, а `https://solnce.pages.dev/**` и `http://localhost:3100/**` оставить для разработки.
2. Edge Functions → Secrets:
   - ✅ `ALLOWED_ORIGINS` = `https://uplace.kg,https://solnce.pages.dev`;
   - ✅ `VAPID_SUBJECT` = `https://uplace.kg`.
3. Пересобрать функцию `push-send`: в ней теперь новый адрес по умолчанию. 🤖 Подготовлю код.
4. Письма:
   - отправитель вида `Uplace <noreply@uplace.kg>` вместо Gmail;
   - нужна почта на домене — бесплатно через Cloudflare Email Routing (только приём) плюс сервис отправки (Resend, Brevo и т. п.);
   - в DNS добавить записи SPF, DKIM и DMARC, чтобы письма не уходили в спам.

   🤖 Распишу по шагам, когда выберете сервис. Пароль и ключ сервиса вводите вы.

## 3. Google и Telegram 👤

- **Google Cloud → OAuth:**
  - добавить `https://uplace.kg` в Authorized JavaScript origins;
  - на экране согласия указать домен `uplace.kg`, ссылки на `/privacy` и `/terms`, логотип;
  - Redirect URI (адрес Supabase) не меняется.
- ✅ **Telegram (18.12):** новый бот @uplace_kg_bot (имя Uplace, описание, домен uplace.kg); токен в секретах Supabase, функция telegram-bot подключена (`?setup=1`), номер бота в Cloudflare Pages → `NEXT_PUBLIC_TELEGRAM_BOT_ID`. Старый @solnce_kg_bot больше не используется.
- **Telegram (как было задумано):**
  - в @BotFather → `/setdomain` → `uplace.kg`;
  - вход через Telegram работает только на одном домене, поэтому после этого шага на solnce.pages.dev он отключится, а почта и Google продолжат работать.

## 4. Приложение на телефоне и пуши

- Значок на экране, кэш и подписки на пуши привязаны к адресу. Кто ставил приложение с solnce.pages.dev, должен поставить его заново с uplace.kg. Сейчас это только мы и тестовые пользователи.
- Пуши заработают на новом адресе после повторного разрешения уведомлений.

## 5. Убрать перед открытием 🤖 (по вашему «да»)

- ✅ `TEST_SHOWCASE_BOOKING = false` — примеры жилья только для просмотра (18.12).
- ✅ Строки «Тест: подарок на шариках» и «Тест: уведомления радара», `/gift-boxes`, `GiftTest`, `RadarPushTest` — удалены (18.12).
- Включить CSP полностью: в `_headers` заменить `Content-Security-Policy-Report-Only` на `Content-Security-Policy`, предварительно проверив консоль.
- Open-Meteo (погода): бесплатный тариф только для некоммерческого использования. Нужен платный тариф или другой источник.
- Политика конфиденциальности: проверка юристом (закон КР о персональных данных).
- Обещания на страницах рекламы, которых ещё нет (пробный период, синхронизация iCal): убрать или пометить «скоро».

## 6. После переезда

- Google Search Console и Яндекс Вебмастер:
  - подтвердить сайт (запись TXT в DNS — 👤, текст записи подскажу);
  - отправить `https://uplace.kg/sitemap.xml`.
- Cloudflare Web Analytics — включить для uplace.kg.
- Обновить ссылки:
  - Instagram @uplace.kg — ссылка в профиле;
  - визитки, QR-коды, сообщения хозяевам.
- Агент для Instagram — по плану, после переезда.
- Документацию (`PRODUCTION.md`, `AUTH_SETUP.md`) перевести на uplace.kg. 🤖

## Откат

Если на новом адресе что-то не работает, сайт продолжает работать на solnce.pages.dev: это тот же проект.
Достаточно вернуть в Supabase прежний Site URL. Домен можно отвязать в Custom domains — данные не теряются.
