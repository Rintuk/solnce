-- Панель администратора: роль admin, блокировка людей, модерация объявлений, реклама.
-- Запускать после 001–003. Повторный запуск безопасен.

-- ---------- Роль и блокировка ----------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('guest', 'host', 'admin'));
alter table public.profiles add column if not exists blocked boolean not null default false;

-- Текущий пользователь — администратор? security definer: работает в обход RLS, без рекурсии политик
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and not blocked);
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Сам себе пользователь не может выдать роль admin или снять блокировку
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    if new.role = 'admin' and old.role is distinct from 'admin' then
      raise exception 'Роль администратора назначается только администратором';
    end if;
    if new.blocked is distinct from old.blocked then
      raise exception 'Блокировку меняет только администратор';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

drop policy if exists "Администратор: все профили" on public.profiles;
create policy "Администратор: все профили" on public.profiles
  for select using (public.is_admin());
drop policy if exists "Администратор: изменение профилей" on public.profiles;
create policy "Администратор: изменение профилей" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());
grant update (blocked) on public.profiles to authenticated;

-- ---------- Модерация объявлений ----------
alter table public.listings drop constraint if exists listings_status_check;
alter table public.listings add constraint listings_status_check check (status in ('draft', 'published', 'hidden', 'blocked'));
-- { reason, at, recheckRequested, recheckAt } — причину видит хозяин
alter table public.listings add column if not exists moderation jsonb;

-- Хозяин не может сам вернуть снятое объявление в поиск или снять чужую пометку модератора;
-- может только попросить повторную проверку (recheckRequested)
create or replace function public.listings_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return new; end if;
  if old.status = 'blocked' then
    if new.status <> 'blocked' then
      raise exception 'Объявление снято модератором — вернуть его в поиск может только модератор';
    end if;
    if (new.moderation - 'recheckRequested' - 'recheckAt') is distinct from (old.moderation - 'recheckRequested' - 'recheckAt') then
      raise exception 'Причину снятия меняет только модератор';
    end if;
  elsif new.status = 'blocked' or new.moderation is distinct from old.moderation then
    raise exception 'Снимать объявления может только модератор';
  end if;
  return new;
end $$;
drop trigger if exists listings_guard on public.listings;
create trigger listings_guard before update on public.listings
  for each row execute function public.listings_guard();

drop policy if exists "listings: admin all" on public.listings;
create policy "listings: admin all" on public.listings
  for all using (public.is_admin()) with check (public.is_admin());

-- Объявления заблокированных хозяев не показываем гостям
create or replace view public.listings_public as
  select l.id, l.owner_id, l.type, l.scene, l.settlement, l.region, l.resort, l.area, l.lat, l.lng, l.beach_distance_m, l.images, l.title, l.description,
         l.guests_max, l.bedrooms, l.beds, l.baths, l.area_m2, l.amenities, l.experiences, l.experience_prices, l.custom_amenities, l.custom_experiences, l.rules, l.custom_rules, l.custom_fees,
         l.price_per_night, l.cleaning_fee, l.weekend_price, l.seasonal_prices, l.min_nights, l.free_cancellation, l.blocked_dates, l.created_at, l.updated_at
  from public.listings l
  join public.profiles pr on pr.id = l.owner_id
  where l.status = 'published' and not pr.blocked;
grant select on public.listings_public to anon, authenticated;

-- ---------- Реклама на главной ----------
create table if not exists public.ads (
  id          text primary key default ('ad-' || replace(gen_random_uuid()::text, '-', '')),
  position    smallint not null default 0,
  title       text check (char_length(title) <= 40),
  note        text check (char_length(note) <= 70),
  image       text,                                   -- путь в bucket ads
  href        text check (href ~ '^https?://'),
  advertiser  text check (char_length(advertiser) <= 60), -- только для администратора
  until       date,
  paused      boolean not null default false,
  updated_at  timestamptz not null default now()
);
alter table public.ads enable row level security;

drop policy if exists "ads: admin all" on public.ads;
create policy "ads: admin all" on public.ads
  for all using (public.is_admin()) with check (public.is_admin());

-- Гостям — только действующая реклама и без поля «рекламодатель»
create or replace view public.ads_public as
  select id, position, title, note, image, href
  from public.ads
  where title is not null and href is not null and not paused and (until is null or until >= current_date)
  order by position;
grant select on public.ads_public to anon, authenticated;

insert into storage.buckets (id, name, public) values ('ads', 'ads', true) on conflict (id) do nothing;
drop policy if exists "ads images: admin writes" on storage.objects;
create policy "ads images: admin writes" on storage.objects
  for all using (bucket_id = 'ads' and public.is_admin()) with check (bucket_id = 'ads' and public.is_admin());
