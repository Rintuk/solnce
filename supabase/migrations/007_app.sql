-- Боевая версия: брони, сообщения, избранное, просмотры, имена для чатов.
-- Запускать после 001–006. Повторный запуск безопасен.

-- ---------- Имя хозяина в объявлении (гостям профиль хозяина не виден) ----------
alter table public.listings add column if not exists host_name text not null default '' check (char_length(host_name) <= 80);
alter table public.listings drop constraint if exists listings_min_nights_check;
alter table public.listings add constraint listings_min_nights_check check (min_nights between 1 and 60);

drop view if exists public.listings_public;
create view public.listings_public as
  select l.id, l.type, l.scene, l.settlement, l.region, l.resort, l.area,
         round(l.lat::numeric, 2)::double precision as lat, round(l.lng::numeric, 2)::double precision as lng,
         l.beach_distance_m, l.images, l.title, l.description,
         l.guests_max, l.bedrooms, l.beds, l.baths, l.area_m2, l.amenities, l.experiences, l.experience_prices, l.custom_amenities, l.custom_experiences, l.rules, l.custom_rules, l.custom_fees,
         l.price_per_night, l.cleaning_fee, l.weekend_price, l.seasonal_prices, l.min_nights, l.free_cancellation, l.blocked_dates, l.created_at, l.updated_at,
         l.host_name
  from public.listings l
  join public.profiles pr on pr.id = l.owner_id
  where l.status = 'published' and not pr.blocked;
grant select on public.listings_public to anon, authenticated;

-- Владелец объявления (для триггеров)
create or replace function public.listing_owner(lid text)
returns uuid language sql stable security definer set search_path = public as $$
  select owner_id from public.listings where id = lid;
$$;

-- Имена для чатов и запросов: только имя, без почты и прочего
create or replace view public.public_profiles as
  select id, full_name from public.profiles;
grant select on public.public_profiles to authenticated;

-- ---------- Брони (запросы гостей) ----------
create table if not exists public.bookings (
  id          uuid primary key default gen_random_uuid(),
  listing_id  text references public.listings (id) on delete set null,
  guest_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  host_id     uuid references auth.users (id) on delete set null,
  guest_name  text not null default '' check (char_length(guest_name) <= 80),
  check_in    date not null,
  check_out   date not null,
  guests      jsonb not null default '{"adults":1,"children":0,"pets":0}'::jsonb,
  total       integer not null default 0 check (total between 0 and 100000000),  -- ориентир, сом; оплата напрямую хозяину
  status      text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
  message     text check (char_length(message) <= 1000),
  flex_days   smallint check (flex_days between 0 and 7),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (check_out > check_in)
);
create index if not exists bookings_guest_idx on public.bookings (guest_id);
create index if not exists bookings_host_idx on public.bookings (host_id);
create index if not exists bookings_listing_idx on public.bookings (listing_id);
alter table public.bookings enable row level security;

drop trigger if exists bookings_touch on public.bookings;
create trigger bookings_touch before update on public.bookings
  for each row execute function public.touch_updated_at();

-- Новый запрос: гость — тот, кто вошёл; хозяин — владелец объявления; даты в будущем,
-- объявление опубликовано, гостей не больше вместимости, ночей не меньше минимума, даты не заняты
create or replace function public.bookings_insert_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare l public.listings;
begin
  if public.is_service() then return new; end if;
  new.guest_id := auth.uid();
  new.status := 'pending';
  select * into l from public.listings where id = new.listing_id;
  if l.id is null or l.status <> 'published' then raise exception 'Объявление недоступно для брони'; end if;
  if l.owner_id = auth.uid() then raise exception 'Нельзя бронировать своё объявление'; end if;
  new.host_id := l.owner_id;
  if new.check_in < current_date then raise exception 'Дата заезда уже прошла'; end if;
  if (new.check_out - new.check_in) < l.min_nights then raise exception 'Слишком короткое проживание'; end if;
  if coalesce((new.guests->>'adults')::int, 0) < 1
     or coalesce((new.guests->>'adults')::int, 0) + coalesce((new.guests->>'children')::int, 0) > l.guests_max then
    raise exception 'Неверное число гостей';
  end if;
  if exists (select 1 from unnest(l.blocked_dates) d where d >= new.check_in and d < new.check_out) then
    raise exception 'Даты заняты';
  end if;
  return new;
end $$;
drop trigger if exists bookings_insert_guard on public.bookings;
create trigger bookings_insert_guard before insert on public.bookings
  for each row execute function public.bookings_insert_guard();

-- Изменение: хозяин меняет только статус (подтвердить / отменить)
create or replace function public.bookings_update_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() or public.is_admin() then return new; end if;
  if auth.uid() is distinct from old.host_id then raise exception 'Менять запрос может только хозяин'; end if;
  if (to_jsonb(new) - 'status' - 'updated_at') is distinct from (to_jsonb(old) - 'status' - 'updated_at') then
    raise exception 'Хозяин меняет только статус запроса';
  end if;
  if new.status not in ('confirmed', 'cancelled', 'completed') then raise exception 'Недопустимый статус'; end if;
  return new;
end $$;
drop trigger if exists bookings_update_guard on public.bookings;
create trigger bookings_update_guard before update on public.bookings
  for each row execute function public.bookings_update_guard();

drop policy if exists "bookings: participants read" on public.bookings;
create policy "bookings: participants read" on public.bookings
  for select using (guest_id = auth.uid() or host_id = auth.uid() or public.is_admin());

drop policy if exists "bookings: guest creates" on public.bookings;
create policy "bookings: guest creates" on public.bookings
  for insert to authenticated
  with check (
    guest_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'guest' and not p.blocked)
  );

drop policy if exists "bookings: host updates" on public.bookings;
create policy "bookings: host updates" on public.bookings
  for update using ((host_id = auth.uid() and public.is_active()) or public.is_admin());

-- Точный адрес — гостю с подтверждённой бронью, хозяину и администратору
create or replace function public.listing_address(lid text)
returns text language sql stable security definer set search_path = public as $$
  select l.address from public.listings l
  where l.id = lid and (
    l.owner_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.bookings b where b.listing_id = lid and b.guest_id = auth.uid() and b.status = 'confirmed')
  );
$$;
grant execute on function public.listing_address(text) to authenticated;

-- ---------- Сообщения (диалог = объявление + гость) ----------
create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  listing_id  text not null references public.listings (id) on delete cascade,
  guest_id    uuid not null references auth.users (id) on delete cascade,
  host_id     uuid references auth.users (id) on delete set null,
  sender_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now()
);
create index if not exists messages_chat_idx on public.messages (listing_id, guest_id, created_at);
create index if not exists messages_host_idx on public.messages (host_id, created_at);
alter table public.messages enable row level security;

create or replace function public.messages_insert_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() then return new; end if;
  new.sender_id := auth.uid();
  new.host_id := public.listing_owner(new.listing_id);
  new.created_at := now();
  if new.host_id is null then raise exception 'Объявление не найдено'; end if;
  if new.sender_id <> new.guest_id and new.sender_id <> new.host_id then raise exception 'Нельзя писать в чужой диалог'; end if;
  if new.guest_id = new.host_id then raise exception 'Нельзя писать самому себе'; end if;
  return new;
end $$;
drop trigger if exists messages_insert_guard on public.messages;
create trigger messages_insert_guard before insert on public.messages
  for each row execute function public.messages_insert_guard();

drop policy if exists "messages: participants read" on public.messages;
create policy "messages: participants read" on public.messages
  for select using (guest_id = auth.uid() or host_id = auth.uid() or public.is_admin());

drop policy if exists "messages: participants write" on public.messages;
create policy "messages: participants write" on public.messages
  for insert to authenticated
  with check (public.is_active() and (guest_id = auth.uid() or public.listing_owner(listing_id) = auth.uid()));

-- новые сообщения приходят сразу (Realtime)
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.bookings;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- ---------- Избранное ----------
create table if not exists public.favorites (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  listing_id text not null check (char_length(listing_id) <= 64),  -- в том числе примеры из витрины
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
alter table public.favorites enable row level security;
drop policy if exists "favorites: own" on public.favorites;
create policy "favorites: own" on public.favorites
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Просмотры объявлений (статистика хозяина) ----------
create table if not exists public.listing_views (
  id         bigint generated always as identity primary key,
  listing_id text not null references public.listings (id) on delete cascade,
  viewed_at  timestamptz not null default now()
);
create index if not exists listing_views_idx on public.listing_views (listing_id, viewed_at);
alter table public.listing_views enable row level security;

-- засчитать просмотр может любой посетитель, но только «сейчас» и только опубликованного объявления
drop policy if exists "views: anyone adds" on public.listing_views;
create policy "views: anyone adds" on public.listing_views
  for insert to anon, authenticated
  with check (viewed_at > now() - interval '1 minute' and exists (select 1 from public.listings l where l.id = listing_id and l.status = 'published'));
drop policy if exists "views: owner reads" on public.listing_views;
create policy "views: owner reads" on public.listing_views
  for select using (public.listing_owner(listing_id) = auth.uid() or public.is_admin());

-- ---------- Жалобы: только на объявления из базы, от гостей ----------
drop policy if exists "reports: insert own" on public.reports;
create policy "reports: insert own" on public.reports
  for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open' and public.is_active());

-- ---------- Реклама: картинка — файл из хранилища ads этого проекта ----------
alter table public.ads drop constraint if exists ads_image_path;
alter table public.ads add constraint ads_image_path
  check (image is null or image ~ '^https://[A-Za-z0-9.-]+/storage/v1/object/public/ads/[A-Za-z0-9/_.-]{1,200}$');

-- ---------- Профили: email виден только самому человеку и администратору (политики 001/004) ----------
-- администратору нужны дата регистрации и способ входа для раздела «Люди»
grant select on public.profiles to authenticated;
