-- 011: на каких языках говорит хозяин (коды: ky, ru, en, kk, …) — выбирается в объявлении
alter table public.listings add column if not exists host_languages text[] not null default '{ru}';
alter table public.listings drop constraint if exists listings_host_languages_check;
alter table public.listings add constraint listings_host_languages_check
  check (cardinality(host_languages) between 1 and 20);

-- публичная витрина: те же поля + языки хозяина (новая колонка — в конце)
create or replace view public.listings_public as
  select l.id, l.type, l.scene, l.settlement, l.region, l.resort, l.area,
         round(l.lat::numeric, 2)::double precision as lat, round(l.lng::numeric, 2)::double precision as lng,
         l.beach_distance_m, l.images, l.title, l.description,
         l.guests_max, l.bedrooms, l.beds, l.baths, l.area_m2, l.amenities, l.experiences, l.experience_prices, l.custom_amenities, l.custom_experiences, l.rules, l.custom_rules, l.custom_fees,
         l.price_per_night, l.cleaning_fee, l.weekend_price, l.seasonal_prices, l.min_nights, l.free_cancellation, l.blocked_dates, l.created_at, l.updated_at,
         l.host_name, l.host_languages
  from public.listings l
  join public.profiles pr on pr.id = l.owner_id
  where l.status = 'published' and not pr.blocked;
grant select on public.listings_public to anon, authenticated;
