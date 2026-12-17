-- 044: ограничения частоты — защита от спама и накруток.
-- Кто: вошедший — по своему id; без входа — по адресу (cf-connecting-ip от Cloudflare, его нельзя подделать;
-- в базе хранится только md5 адреса, сам адрес не сохраняется).
-- • Просмотры объявлений: вошедший — один в 30 минут на объявление, без входа — до 5 в 10 минут с адреса;
--   лишние молча не записываются.
-- • Аналитика: до 120 событий в минуту с браузера и 1500 с адреса; лишние молча не записываются.
-- • Показы и нажатия акций: показ — раз в 30 минут, нажатие — раз в 10 минут от человека на акцию.
-- • Сообщения: до 20 в минуту и 500 в сутки. Запросы на бронь: до 10 в час и 30 в сутки.
--   Жалобы: до 10 в сутки. Предложения хозяев: до 60 в сутки. Новые объявления: до 20 в сутки.
--   Сверх лимита — понятная ошибка. Администратор и служебные вызовы не ограничены.
-- Счётчики хранятся сутки, затем удаляются (pg_cron, каждый час).

create table if not exists public.rate_hits (
  bucket text not null,
  key    text not null,
  at     timestamptz not null default now()
);
create index if not exists rate_hits_idx on public.rate_hits (bucket, key, at);
create index if not exists rate_hits_at_idx on public.rate_hits (at);
alter table public.rate_hits enable row level security;  -- политик нет: читать и писать могут только функции ниже
revoke all on public.rate_hits from anon, authenticated, public;

-- Кто делает запрос
create or replace function public.rate_key()
returns text language plpgsql stable security definer set search_path = public as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  ip text;
begin
  if auth.uid() is not null then return 'u:' || auth.uid()::text; end if;
  ip := coalesce(h ->> 'cf-connecting-ip', h ->> 'sb-forwarded-for');
  if ip is null or ip = '' then return 'none'; end if;
  return 'ip:' || md5(ip);
end $$;
revoke all on function public.rate_key() from public, anon, authenticated;

-- Взять одну попытку: true — можно, false — лимит исчерпан
create or replace function public.rate_take(p_bucket text, p_max integer, p_window interval, p_key text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  k text := coalesce(p_key, public.rate_key());
begin
  if (select count(*) from public.rate_hits where bucket = p_bucket and key = k and at > now() - p_window) >= p_max then
    return false;
  end if;
  insert into public.rate_hits (bucket, key) values (p_bucket, k);
  return true;
end $$;
revoke all on function public.rate_take(text, integer, interval, text) from public, anon, authenticated;

-- ---------- Просмотры объявлений ----------
create or replace function public.listing_views_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() then return new; end if;
  if auth.uid() is not null then
    if not public.rate_take('view:' || new.listing_id, 1, interval '30 minutes') then return null; end if;
  -- без входа считаем по адресу, а за одним адресом мобильного оператора бывает много людей — лимит мягче
  elsif not public.rate_take('view:' || new.listing_id, 5, interval '10 minutes') then
    return null;
  end if;
  return new;
end $$;
drop trigger if exists listing_views_rate on public.listing_views;
create trigger listing_views_rate before insert on public.listing_views
  for each row execute function public.listing_views_rate();

-- ---------- Аналитика ----------
create or replace function public.events_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() then return new; end if;
  -- один браузер — до 120 в минуту; один адрес (много людей за мобильным оператором) — до 1500 в минуту
  if not public.rate_take('event', 120, interval '1 minute', 'vid:' || new.vid) then return null; end if;
  if not public.rate_take('event_ip', 1500, interval '1 minute') then return null; end if;
  return new;
end $$;
drop trigger if exists events_rate on public.events;
create trigger events_rate before insert on public.events
  for each row execute function public.events_rate();

-- ---------- Акции: показы и нажатия ----------
create or replace function public.promo_event(p_promo uuid, p_kind text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_kind not in ('view', 'click') then return; end if;
  if not public.rate_take('promo_' || p_kind || ':' || p_promo::text, 1,
                          case when p_kind = 'view' then interval '30 minutes' else interval '10 minutes' end) then
    return;
  end if;
  update public.promos set
    views  = views  + case when p_kind = 'view'  then 1 else 0 end,
    clicks = clicks + case when p_kind = 'click' then 1 else 0 end
  where id = p_promo and not paused;
end $$;
revoke all on function public.promo_event(uuid, text) from public;
grant execute on function public.promo_event(uuid, text) to anon, authenticated;

-- ---------- Сообщения, брони, жалобы, предложения, объявления ----------
create or replace function public.write_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() or public.is_admin() then return new; end if;
  case tg_table_name
    when 'messages' then
      if not public.rate_take('msg_min', 20, interval '1 minute') then
        raise exception 'Слишком много сообщений подряд — подождите минуту';
      end if;
      if not public.rate_take('msg_day', 500, interval '1 day') then
        raise exception 'Достигнут лимит сообщений на сутки. Если это ошибка — напишите в поддержку';
      end if;
    when 'bookings' then
      if not public.rate_take('book_hour', 10, interval '1 hour') then
        raise exception 'Слишком много запросов на бронь — попробуйте через час';
      end if;
      if not public.rate_take('book_day', 30, interval '1 day') then
        raise exception 'Достигнут лимит запросов на бронь на сутки';
      end if;
    when 'reports' then
      if not public.rate_take('report_day', 10, interval '1 day') then
        raise exception 'Слишком много жалоб за сутки. Если нарушений много — напишите в поддержку';
      end if;
    when 'offers' then
      if not public.rate_take('offer_day', 60, interval '1 day') then
        raise exception 'Достигнут лимит предложений на сутки';
      end if;
    when 'listings' then
      if not public.rate_take('listing_day', 20, interval '1 day') then
        raise exception 'Слишком много новых объявлений за сутки. Если вам нужно больше — напишите в поддержку';
      end if;
    else null;
  end case;
  return new;
end $$;

drop trigger if exists write_rate on public.messages;
create trigger write_rate before insert on public.messages for each row execute function public.write_rate();
drop trigger if exists write_rate on public.bookings;
create trigger write_rate before insert on public.bookings for each row execute function public.write_rate();
drop trigger if exists write_rate on public.reports;
create trigger write_rate before insert on public.reports for each row execute function public.write_rate();
drop trigger if exists write_rate on public.offers;
create trigger write_rate before insert on public.offers for each row execute function public.write_rate();
drop trigger if exists write_rate on public.listings;
create trigger write_rate before insert on public.listings for each row execute function public.write_rate();

-- Функции-триггеры напрямую не вызываются
revoke all on function public.listing_views_rate() from public, anon, authenticated;
revoke all on function public.events_rate() from public, anon, authenticated;
revoke all on function public.write_rate() from public, anon, authenticated;

-- ---------- Уборка счётчиков ----------
select cron.unschedule(jobid) from cron.job where jobname = 'solnce-rate-hits-cleanup';
select cron.schedule('solnce-rate-hits-cleanup', '17 * * * *', $$delete from public.rate_hits where at < now() - interval '1 day'$$);

-- Проверка
select
  (select count(*) from pg_trigger where tgname in ('listing_views_rate', 'events_rate', 'write_rate') and not tgisinternal) as triggers,  -- ждём 7
  (select count(*) from cron.job where jobname = 'solnce-rate-hits-cleanup') as cron_job,                                            -- ждём 1
  has_table_privilege('anon', 'public.rate_hits', 'select') as anon_reads_hits;                                                       -- ждём false
