-- 048. «На территории»: общие удобства пансионатов, гостиниц, хостелов (пляж, столовая, бассейн…)
-- с пометкой «за доплату». Формат: [{"id": "pool_outdoor", "paid": true}, …]

alter table public.listings add column if not exists facilities jsonb not null default '[]'::jsonb;
alter table public.listings drop constraint if exists listings_facilities_shape;
alter table public.listings add constraint listings_facilities_shape
  check (jsonb_typeof(facilities) = 'array' and jsonb_array_length(facilities) <= 60 and pg_column_size(facilities) <= 8000);

-- Витрина: та же, что в 047, плюс facilities в конце
create or replace view public.listings_public as
  select l.id, l.type, l.scene, l.settlement, l.region, l.resort, l.area,
         round(l.lat::numeric, 2)::double precision as lat, round(l.lng::numeric, 2)::double precision as lng,
         l.beach_distance_m, l.images, l.title, l.description,
         l.guests_max, l.bedrooms, l.beds, l.baths, l.area_m2, l.amenities, l.experiences, l.experience_prices, l.custom_amenities, l.custom_experiences, l.rules, l.custom_rules, l.custom_fees,
         l.price_per_night, l.cleaning_fee, l.weekend_price, l.seasonal_prices, l.min_nights, l.free_cancellation, l.blocked_dates, l.created_at, l.updated_at,
         l.host_name, l.host_languages,
         coalesce(lr.rating, 0)::double precision as rating, coalesce(lr.cnt, 0) as reviews_count,
         coalesce(hr.rating, 0)::double precision as host_rating, coalesce(hr.cnt, 0) as host_reviews_count,
         l.scene_label, l.landmark, l.landmark_m,
         l.pinned,
         l.rooms,
         l.facilities
  from public.listings l
  join public.profiles pr on pr.id = l.owner_id
  left join lateral (
    select round(avg(r.rating)::numeric, 2) as rating, count(*)::int as cnt from public.reviews r
    where r.listing_id = l.id and r.direction = 'guest' and public.review_visible(r)
  ) lr on true
  left join lateral (
    select round(avg(r.rating)::numeric, 2) as rating, count(*)::int as cnt from public.reviews r
    where r.target_id = l.owner_id and r.direction = 'guest' and public.review_visible(r)
  ) hr on true
  where l.status = 'published' and not pr.blocked;

grant select on public.listings_public to anon, authenticated;
revoke insert, update, delete, truncate on public.listings_public from anon, authenticated;

-- Проверка: 1 / 1
select (select count(*) from information_schema.columns where table_name = 'listings' and column_name = 'facilities') as table_col,
       (select count(*) from information_schema.columns where table_name = 'listings_public' and column_name = 'facilities') as view_col;
