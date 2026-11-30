-- 012: Радар для гостей, уведомления и пуши (для установленного приложения)
--
-- radars             — сохранённые поиски гостя (фильтры как в поиске)
-- notifications      — лента уведомлений (колокольчик); создаются только триггерами базы
-- push_subscriptions — устройства, куда слать пуши (Web Push)
-- После вставки уведомления база зовёт функцию push-send (pg_net), она рассылает пуш.

create extension if not exists pg_net;

/* ---------- Радары ---------- */
create table if not exists public.radars (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null default '' check (char_length(title) <= 120),
  -- те же поля, что SearchFilters: query, category, priceMin, priceMax, types, amenities, freeCancellation, guests, checkIn, checkOut
  filters     jsonb not null default '{}'::jsonb check (pg_column_size(filters) < 4000),
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists radars_user_idx on public.radars (user_id);
create index if not exists radars_active_idx on public.radars (active) where active;
alter table public.radars enable row level security;

drop trigger if exists radars_touch on public.radars;
create trigger radars_touch before update on public.radars
  for each row execute function public.touch_updated_at();

-- не больше 20 радаров на человека (пока бесплатно; позже — за бонусы)
create or replace function public.radars_insert_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() then return new; end if;
  new.user_id := auth.uid();
  if (select count(*) from public.radars where user_id = new.user_id) >= 20 then
    raise exception 'Не больше 20 радаров';
  end if;
  return new;
end $$;
drop trigger if exists radars_insert_guard on public.radars;
create trigger radars_insert_guard before insert on public.radars
  for each row execute function public.radars_insert_guard();

drop policy if exists "radars: own" on public.radars;
create policy "radars: own" on public.radars
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.radars to authenticated;

/* ---------- Уведомления ---------- */
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('radar_new', 'radar_dates', 'radar_price', 'message', 'booking_new',
                                            'booking_confirmed', 'booking_cancelled', 'trip_reminder', 'moderation')),
  title       text not null check (char_length(title) <= 160),
  body        text not null default '' check (char_length(body) <= 400),
  url         text not null default '/' check (char_length(url) <= 300),
  listing_id  text,
  dedupe_key  text,
  read_at     timestamptz,
  pushed_at   timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create unique index if not exists notifications_dedupe_idx on public.notifications (user_id, dedupe_key) where dedupe_key is not null;
alter table public.notifications enable row level security;

drop policy if exists "notifications: own read" on public.notifications;
create policy "notifications: own read" on public.notifications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "notifications: own mark read" on public.notifications;
create policy "notifications: own mark read" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "notifications: own delete" on public.notifications;
create policy "notifications: own delete" on public.notifications
  for delete to authenticated using (user_id = auth.uid());
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

/* ---------- Устройства для пушей ---------- */
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint    text not null unique check (char_length(endpoint) <= 1000),
  p256dh      text not null check (char_length(p256dh) <= 200),
  auth        text not null check (char_length(auth) <= 100),
  user_agent  text check (char_length(user_agent) <= 300),
  created_at  timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;

create or replace function public.push_subscriptions_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() then return new; end if;
  new.user_id := auth.uid();
  -- то же устройство под другим аккаунтом: старую привязку убираем
  delete from public.push_subscriptions where endpoint = new.endpoint and user_id <> new.user_id;
  return new;
end $$;
drop trigger if exists push_subscriptions_guard on public.push_subscriptions;
create trigger push_subscriptions_guard before insert on public.push_subscriptions
  for each row execute function public.push_subscriptions_guard();

drop policy if exists "push: own" on public.push_subscriptions;
create policy "push: own" on public.push_subscriptions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on public.push_subscriptions to authenticated;

/* ---------- Создать уведомление (только изнутри базы) ---------- */
create or replace function public.notify(p_user uuid, p_kind text, p_title text, p_body text, p_url text,
                                         p_listing text default null, p_dedupe text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  insert into public.notifications (user_id, kind, title, body, url, listing_id, dedupe_key)
  values (p_user, p_kind, left(p_title, 160), left(coalesce(p_body, ''), 400), left(coalesce(p_url, '/'), 300), p_listing, p_dedupe)
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
end $$;
revoke all on function public.notify(uuid, text, text, text, text, text, text) from public, anon, authenticated;

-- После вставки — пуш на устройства (если они есть)
create or replace function public.notifications_push()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.push_subscriptions where user_id = new.user_id) then
    perform net.http_post(
      url := 'https://cxnehxuiinaswqgjvqwm.supabase.co/functions/v1/push-send',
      body := jsonb_build_object('id', new.id),
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  end if;
  return new;
exception when others then
  return new; -- пуш не должен ломать само действие
end $$;
drop trigger if exists notifications_push on public.notifications;
create trigger notifications_push after insert on public.notifications
  for each row execute function public.notifications_push();

/* ---------- Подходит ли объявление под радар ---------- */
create or replace function public.listing_free(p_listing public.listings, p_in date, p_out date)
returns boolean language sql stable security definer set search_path = public as $$
  select p_in >= current_date and p_out > p_in
     and (p_out - p_in) >= coalesce(p_listing.min_nights, 1)
     and not exists (select 1 from unnest(p_listing.blocked_dates) d where d >= p_in and d < p_out)
     and not exists (select 1 from public.bookings b
                     where b.listing_id = p_listing.id and b.status = 'confirmed'
                       and b.check_in < p_out and b.check_out > p_in);
$$;

create or replace function public.radar_matches(r public.radars, l public.listings)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  f jsonb := r.filters;
  q text := lower(trim(coalesce(f->>'query', '')));
  hay text;
  cat text := f->>'category';
  ci date; co date;
begin
  if not r.active or l.status <> 'published' or l.owner_id = r.user_id then return false; end if;
  if q <> '' then
    hay := lower(concat_ws(' ', l.title, l.settlement, 'кыргызстан', l.resort,
             case l.area when 'private' then 'частный сектор' when 'resort' then 'пансионат' end));
    if position(q in hay) = 0 then return false; end if;
  end if;
  if cat = 'beachfront' and l.beach_distance_m > 100 then return false; end if;
  if cat = 'villa' and l.type not in ('villa', 'house') then return false; end if;
  if cat = 'bungalow' and l.type not in ('bungalow', 'yurt', 'eco') then return false; end if;
  if cat = 'pool' and not ('private_pool' = any (l.amenities)) then return false; end if;
  if cat in ('overwater', 'surf') then return false; end if; -- у объявлений хозяев таких подборок нет
  if (f ? 'priceMin') and jsonb_typeof(f->'priceMin') = 'number' and l.price_per_night < (f->>'priceMin')::numeric then return false; end if;
  if (f ? 'priceMax') and jsonb_typeof(f->'priceMax') = 'number' and l.price_per_night > (f->>'priceMax')::numeric then return false; end if;
  if jsonb_typeof(f->'types') = 'array' and jsonb_array_length(f->'types') > 0
     and not (f->'types') ? l.type then return false; end if;
  if jsonb_typeof(f->'amenities') = 'array' and jsonb_array_length(f->'amenities') > 0
     and not (array(select jsonb_array_elements_text(f->'amenities')) <@ l.amenities) then return false; end if;
  if coalesce((f->>'freeCancellation')::boolean, false) and not l.free_cancellation then return false; end if;
  if jsonb_typeof(f->'guests') = 'number' and l.guests_max < (f->>'guests')::int then return false; end if;
  if coalesce(f->>'checkIn', '') <> '' and coalesce(f->>'checkOut', '') <> '' then
    ci := (f->>'checkIn')::date; co := (f->>'checkOut')::date;
    if not public.listing_free(l, ci, co) then return false; end if;
  end if;
  return true;
exception when others then
  return false;
end $$;

-- Радары с датами, которые уже прошли, не срабатывают
create or replace function public.radar_alive(r public.radars)
returns boolean language sql stable as $$
  select r.active and (coalesce(r.filters->>'checkIn', '') = '' or (r.filters->>'checkIn')::date >= current_date);
$$;

/* ---------- Объявления: радар и модерация ---------- */
create or replace function public.listings_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  r public.radars;
  link text := '/property?id=' || new.id;
  place text := coalesce(nullif(new.settlement, ''), 'Иссык-Куль');
  was_published boolean := tg_op = 'UPDATE' and old.status = 'published';
begin
  -- модерация: сняли или вернули
  if tg_op = 'UPDATE' and old.status is distinct from new.status then
    if new.status = 'blocked' then
      perform public.notify(new.owner_id, 'moderation', 'Объявление снято с публикации',
        '«' || new.title || '»: ' || coalesce(new.moderation->>'reason', 'нарушение правил') || '. Исправьте и отправьте на проверку',
        '/host/objects/manage?id=' || new.id, new.id, null);
    elsif old.status = 'blocked' and new.status = 'published' then
      perform public.notify(new.owner_id, 'moderation', 'Объявление снова опубликовано',
        '«' || new.title || '» прошло проверку и видно гостям', '/host/objects/manage?id=' || new.id, new.id, null);
    end if;
  end if;

  if new.status <> 'published' then return new; end if;

  for r in select * from public.radars where active loop
    continue when not public.radar_alive(r);
    continue when not public.radar_matches(r, new);
    if not was_published then
      -- новое объявление
      perform public.notify(r.user_id, 'radar_new', 'Радар: новое жильё — ' || place,
        new.title || ' · ' || new.price_per_night || ' сом/ночь', link, new.id, 'radar_new:' || r.id || ':' || new.id);
    else
      -- цена снизилась
      if new.price_per_night < old.price_per_night then
        perform public.notify(r.user_id, 'radar_price', 'Радар: цена снизилась — ' || place,
          new.title || ': ' || old.price_per_night || ' → ' || new.price_per_night || ' сом/ночь', link, new.id,
          'radar_price:' || r.id || ':' || new.id || ':' || new.price_per_night);
      -- освободились даты (раньше в датах радара было занято, теперь свободно)
      elsif coalesce(r.filters->>'checkIn', '') <> '' and new.blocked_dates is distinct from old.blocked_dates
            and not public.listing_free(old, (r.filters->>'checkIn')::date, (r.filters->>'checkOut')::date) then
        perform public.notify(r.user_id, 'radar_dates', 'Радар: освободились даты — ' || place,
          new.title || ' свободно ' || to_char((r.filters->>'checkIn')::date, 'DD.MM') || '–' || to_char((r.filters->>'checkOut')::date, 'DD.MM'),
          link, new.id, 'radar_dates:' || r.id || ':' || new.id || ':' || current_date);
      end if;
    end if;
  end loop;
  return new;
exception when others then
  return new; -- уведомления не должны мешать сохранению объявления
end $$;
drop trigger if exists listings_notify on public.listings;
create trigger listings_notify after insert or update on public.listings
  for each row execute function public.listings_notify();

/* ---------- Брони ---------- */
create or replace function public.bookings_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  l public.listings;
  r public.radars;
  dates text := to_char(new.check_in, 'DD.MM') || '–' || to_char(new.check_out, 'DD.MM');
begin
  select * into l from public.listings where id = new.listing_id;
  if tg_op = 'INSERT' then
    perform public.notify(new.host_id, 'booking_new', 'Новый запрос на бронь',
      coalesce(nullif(new.guest_name, ''), 'Гость') || ' · ' || coalesce(l.title, 'объект') || ' · ' || dates, '/host', new.listing_id, null);
  elsif old.status is distinct from new.status then
    if new.status = 'confirmed' then
      perform public.notify(new.guest_id, 'booking_confirmed', 'Бронь подтверждена 🎉',
        coalesce(l.title, 'Жильё') || ' · ' || dates || '. Адрес — в «Поездках»', '/trips', new.listing_id, null);
    elsif new.status = 'cancelled' then
      perform public.notify(new.guest_id, 'booking_cancelled', 'Бронь отменена',
        coalesce(l.title, 'Жильё') || ' · ' || dates, '/trips', new.listing_id, null);
      -- освободились даты — радарам, которые их ждали
      if old.status = 'confirmed' and l.id is not null and l.status = 'published' then
        for r in select * from public.radars where active and coalesce(filters->>'checkIn', '') <> ''
                   and (filters->>'checkIn')::date < new.check_out and (filters->>'checkOut')::date > new.check_in loop
          continue when not public.radar_alive(r) or r.user_id = new.guest_id;
          continue when not public.radar_matches(r, l);
          perform public.notify(r.user_id, 'radar_dates', 'Радар: освободились даты — ' || coalesce(nullif(l.settlement, ''), 'Иссык-Куль'),
            l.title || ' свободно ' || to_char((r.filters->>'checkIn')::date, 'DD.MM') || '–' || to_char((r.filters->>'checkOut')::date, 'DD.MM'),
            '/property?id=' || l.id, l.id, 'radar_dates:' || r.id || ':' || l.id || ':' || current_date);
        end loop;
      end if;
    end if;
  end if;
  return new;
exception when others then
  return new;
end $$;
drop trigger if exists bookings_notify on public.bookings;
create trigger bookings_notify after insert or update on public.bookings
  for each row execute function public.bookings_notify();

/* ---------- Сообщения в чате ---------- */
create or replace function public.messages_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  to_user uuid := case when new.sender_id = new.guest_id then new.host_id else new.guest_id end;
  who text;
begin
  select nullif(full_name, '') into who from public.profiles where id = new.sender_id;
  -- не засыпаем пушами: одно непрочитанное уведомление на диалог за 3 минуты
  if exists (select 1 from public.notifications
             where user_id = to_user and kind = 'message' and listing_id = new.listing_id and read_at is null
               and url like '%' || new.guest_id::text || '%' and created_at > now() - interval '3 minutes') then
    return new;
  end if;
  perform public.notify(to_user, 'message', coalesce(who, 'Новое сообщение'), left(new.body, 140),
    '/messages?c=' || new.listing_id || '~' || new.guest_id, new.listing_id, null);
  return new;
exception when others then
  return new;
end $$;
drop trigger if exists messages_notify on public.messages;
create trigger messages_notify after insert on public.messages
  for each row execute function public.messages_notify();

/* ---------- Напоминание о поездке: накануне заезда ---------- */
create or replace function public.notify_trip_reminders()
returns void language plpgsql security definer set search_path = public as $$
declare b record;
begin
  for b in select bk.*, l.title, l.address from public.bookings bk join public.listings l on l.id = bk.listing_id
           where bk.status = 'confirmed' and bk.check_in = current_date + 1 loop
    perform public.notify(b.guest_id, 'trip_reminder', 'Завтра заезд!',
      b.title || coalesce(' · ' || nullif(b.address, ''), '') || '. Напишите хозяину, во сколько приедете',
      '/trips', b.listing_id, 'trip:' || b.id);
  end loop;
end $$;
revoke all on function public.notify_trip_reminders() from public, anon, authenticated;

-- каждый день в 9:00 по Бишкеку (03:00 UTC)
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'solnce-trip-reminders';
select cron.schedule('solnce-trip-reminders', '0 3 * * *', 'select public.notify_trip_reminders()');

-- Realtime: новые уведомления сразу в колокольчик
do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; end $$;
