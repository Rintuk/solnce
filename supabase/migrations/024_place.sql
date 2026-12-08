-- Где находится жильё: свой вариант места («У реки», «В ущелье») и расстояние до ориентира
-- (в городе — до центра, в горах — до подъёмника, или свой ориентир). У озера по-прежнему beach_distance_m.

-- тип места: + «своё»
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.listings'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%scene%'
             and conname <> 'listings_publish_ready'  -- проверку публикации не трогаем
  loop
    execute format('alter table public.listings drop constraint %I', c);
  end loop;
end $$;
alter table public.listings add constraint listings_scene_check check (scene in ('beach', 'mountains', 'city', 'other'));

alter table public.listings
  add column if not exists scene_label text,
  add column if not exists landmark text,
  add column if not exists landmark_m int;
alter table public.listings drop constraint if exists listings_scene_label_len;
alter table public.listings add constraint listings_scene_label_len check (char_length(scene_label) <= 40);
alter table public.listings drop constraint if exists listings_landmark_len;
alter table public.listings add constraint listings_landmark_len check (char_length(landmark) <= 40);
alter table public.listings drop constraint if exists listings_landmark_m_range;
alter table public.listings add constraint listings_landmark_m_range check (landmark_m between 0 and 500000);

-- Витрина: новые колонки — в конце
create or replace view public.listings_public as
  select l.id, l.type, l.scene, l.settlement, l.region, l.resort, l.area,
         round(l.lat::numeric, 2)::double precision as lat, round(l.lng::numeric, 2)::double precision as lng,
         l.beach_distance_m, l.images, l.title, l.description,
         l.guests_max, l.bedrooms, l.beds, l.baths, l.area_m2, l.amenities, l.experiences, l.experience_prices, l.custom_amenities, l.custom_experiences, l.rules, l.custom_rules, l.custom_fees,
         l.price_per_night, l.cleaning_fee, l.weekend_price, l.seasonal_prices, l.min_nights, l.free_cancellation, l.blocked_dates, l.created_at, l.updated_at,
         l.host_name, l.host_languages,
         coalesce(lr.rating, 0)::double precision as rating, coalesce(lr.cnt, 0) as reviews_count,
         coalesce(hr.rating, 0)::double precision as host_rating, coalesce(hr.cnt, 0) as host_reviews_count,
         l.scene_label, l.landmark, l.landmark_m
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
