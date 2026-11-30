-- Объявления хозяев и их фото.
-- Пока Supabase не подключён, сайт хранит объявления в браузере (apps/web/src/lib/listings.ts, store.tsx),
-- поля ниже совпадают с типом HostListing (packages/types).

create table if not exists public.listings (
  id            text primary key default ('l-' || replace(gen_random_uuid()::text, '-', '')),
  owner_id      uuid not null references auth.users (id) on delete cascade,
  status        text not null default 'draft' check (status in ('draft', 'published', 'hidden')),

  -- 1. Тип и место
  type          text not null default 'house' check (type in ('house', 'apartment', 'guesthouse', 'villa', 'yurt', 'eco', 'bungalow')),
  scene         text check (scene in ('beach', 'mountains', 'city')),
  settlement    text not null default '',
  region        text,             -- область: для места, введённого вручную (не из списка)
  resort        text,             -- пансионат или дом отдыха (видно гостям, ищется)
  area          text check (area in ('resort', 'private')),  -- на территории пансионата или частный сектор
  lat           double precision,
  lng           double precision,
  beach_distance_m integer not null default 500 check (beach_distance_m >= 0),
  -- точный адрес: виден только владельцу и гостю с подтверждённой бронью (см. политику ниже — отдаём через функцию)
  address       text not null default '',

  -- 2. Фото: пути в Storage (bucket listing-photos), первый — обложка
  images        text[] not null default '{}',

  -- 3. Описание
  title         text not null default '' check (char_length(title) <= 60),
  description   text not null default '' check (char_length(description) <= 2000),
  guests_max    smallint not null default 2 check (guests_max between 1 and 30),
  bedrooms      smallint not null default 1 check (bedrooms between 0 and 20),
  beds          smallint not null default 1 check (beds between 1 and 40),
  baths         smallint not null default 1 check (baths between 0 and 10),
  area_m2       integer not null default 0 check (area_m2 between 0 and 5000),

  -- 4–5. Удобства и занятия рядом (цены хозяина на занятия: {"sup_rental": 800, "bbq": 0})
  amenities     text[] not null default '{}',
  experiences   text[] not null default '{}',
  experience_prices jsonb not null default '{}'::jsonb,
  -- свои пункты хозяина с Капи-значком: [{"id","label","icon","price"?}]
  custom_amenities   jsonb not null default '[]'::jsonb,
  custom_experiences jsonb not null default '[]'::jsonb,  -- [{"id","title","duration","price","icon"}]
  rules              text[] not null default '{}',         -- правила из списка: no_smoking, quiet_hours…
  custom_rules       jsonb not null default '[]'::jsonb,
  custom_fees        jsonb not null default '[]'::jsonb,  -- доплаты по договорённости

  -- 6. Цена и правила (сомы)
  price_per_night integer not null default 0 check (price_per_night between 0 and 500000),
  cleaning_fee  integer not null default 0 check (cleaning_fee between 0 and 100000),
  -- никаких автоматических наценок: цену выходных и особые периоды задаёт хозяин
  weekend_price integer check (weekend_price between 500 and 500000),
  seasonal_prices jsonb not null default '[]'::jsonb,  -- [{"id","label","from":"2026-12-30","to":"2027-01-08","price":9000}]
  min_nights    smallint not null default 1 check (min_nights between 1 and 30),
  free_cancellation boolean not null default true,

  -- 7. Календарь: занятые даты
  blocked_dates date[] not null default '{}',

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- публиковать можно только заполненное объявление
  constraint listings_publish_ready check (
    status <> 'published' or (
      scene is not null and settlement <> '' and cardinality(images) >= 3
      and char_length(title) >= 10 and char_length(description) >= 40
      and price_per_night >= 500
    )
  )
);

create index if not exists listings_owner_idx on public.listings (owner_id);
create index if not exists listings_published_idx on public.listings (status) where status = 'published';

drop trigger if exists listings_touch on public.listings;
create trigger listings_touch before update on public.listings
  for each row execute function public.touch_updated_at();

alter table public.listings enable row level security;

-- Таблицу целиком (с точным адресом) читает только владелец.
-- Гости читают опубликованные объявления через представление listings_public — без адреса.
drop policy if exists "listings: read published or own" on public.listings;
drop policy if exists "listings: owner reads" on public.listings;
create policy "listings: owner reads" on public.listings
  for select using (owner_id = auth.uid());

-- Создавать и менять — только свои и только хозяевам
drop policy if exists "listings: host inserts own" on public.listings;
create policy "listings: host inserts own" on public.listings
  for insert with check (
    owner_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'host')
  );

drop policy if exists "listings: owner updates" on public.listings;
create policy "listings: owner updates" on public.listings
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "listings: owner deletes" on public.listings;
create policy "listings: owner deletes" on public.listings
  for delete using (owner_id = auth.uid());

-- Адрес не должен уходить гостям вместе с объявлением: отдаём публичные поля через представление
create or replace view public.listings_public as
  select id, owner_id, type, scene, settlement, region, resort, area, lat, lng, beach_distance_m, images, title, description,
         guests_max, bedrooms, beds, baths, area_m2, amenities, experiences, experience_prices, custom_amenities, custom_experiences, rules, custom_rules, custom_fees,
         price_per_night, cleaning_fee, weekend_price, seasonal_prices, min_nights, free_cancellation, blocked_dates, created_at, updated_at
  from public.listings
  where status = 'published';

grant select on public.listings_public to anon, authenticated;

-- Storage: фото объявлений. Публичное чтение, загрузка — в папку со своим id: listing-photos/<user_id>/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "listing photos: owner uploads" on storage.objects;
create policy "listing photos: owner uploads" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "listing photos: owner deletes" on storage.objects;
create policy "listing photos: owner deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
