# Боевая версия: Cloudflare Pages + Supabase

Сайт статический (Cloudflare Pages, `solnce.pages.dev`). Вход, данные и фото — в Supabase.
Без переменных Supabase сайт работает в демо-режиме: данные в браузере, так работает
пробная копия на GitHub Pages.

## Что где хранится

| Данные | Таблица / место | Кто видит |
|---|---|---|
| Профили, роли, блокировка | `profiles` | сам человек; администратор — всех |
| Объявления | `listings`, витрина `listings_public` | все — опубликованные (без адреса и владельца); хозяин — свои; админ — все |
| Фото объявлений | Storage `listing-photos/<id хозяина>/…` | все (публичные ссылки) |
| Точный адрес | функция `listing_address()` | хозяин, админ, гость с подтверждённой бронью |
| Запросы на бронь | `bookings` | гость и хозяин этого запроса, админ |
| Сообщения | `messages` (+ Realtime) | гость и хозяин диалога, админ |
| Избранное | `favorites` | только сам |
| Просмотры | `listing_views` | хозяин объявления, админ |
| Жалобы | `reports` | автор — свои; админ — все |
| Реклама | `ads`, витрина `ads_public`, Storage `ads` | все — действующая; админ — все |

Права проверяет база (RLS и триггеры в `supabase/migrations`), а не сайт.

## Запуск — по шагам

1. **Supabase → New project** (регион Central EU / Frankfurt). Пароль базы хранит владелец.
2. **SQL Editor:** по очереди выполнить `001` … `007` из `supabase/migrations`.
3. **Authentication → URL Configuration:**
   - Site URL: `https://solnce.pages.dev`
   - Redirect URLs: `https://solnce.pages.dev/**`, `http://localhost:3100/**`
4. **Authentication → Emails / Providers → Email:** вход по коду. В шаблоне письма «Magic Link» должен быть `{{ .Token }}` — подробнее в `AUTH_SETUP.md`, раздел 4.
5. **Google:** клиент OAuth в Google Cloud. Redirect URI: `https://<проект>.supabase.co/auth/v1/callback`. Client ID и Secret владелец вписывает сам в Authentication → Providers → Google.
6. **Telegram:**
   - бот в @BotFather → `/setdomain` → `solnce.pages.dev`;
   - Edge Functions → создать функцию `telegram-login` с кодом из `supabase/functions/telegram-login/index.ts`, выключить «Verify JWT»;
   - Edge Functions → Secrets: `TELEGRAM_BOT_TOKEN` (вписывает владелец) и `ALLOWED_ORIGINS=https://solnce.pages.dev`.
7. **Cloudflare Pages → solnce → Settings → Variables** (Production), затем Retry deployment:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://<проект>.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = публичный ключ (anon / publishable)
   - `NEXT_PUBLIC_TELEGRAM_BOT_ID` = цифры до двоеточия в токене бота
8. **Первый администратор:** войти на сайт, затем в SQL Editor выполнить:

   ```sql
   update public.profiles set role = 'admin' where email = 'почта@пример';
   ```

## Ключи

- **anon / publishable** — публичный, его можно хранить в переменных Cloudflare.
- **service_role / secret** — только внутри Supabase: функции получают его автоматически. В сайт и в git он не попадает.
- **Токен бота Telegram** — только в Secrets функции.
