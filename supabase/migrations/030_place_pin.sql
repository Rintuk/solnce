-- 030: точка на карте и «Как добраться» — для мест без адреса (в горах, в ущелье).
-- Точную точку хозяин ставит сам (lat/lng); в витрине координаты, как и раньше, округлены (~1 км) — посторонние видят только район.
-- Точная точка, адрес и «Как добраться» открываются гостю только после подтверждения брони (booking_place).

alter table public.listings
  add column if not exists pinned boolean not null default false,
  add column if not exists directions text;
alter table public.listings drop constraint if exists listings_directions_len;
alter table public.listings add constraint listings_directions_len check (char_length(directions) <= 500);

-- Витрина: + pinned (только признак, без точных координат) — в конце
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
         l.pinned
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

-- Место для подтверждённой брони: гостю и хозяину этой брони
create or replace function public.booking_place(p_booking uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'address', nullif(trim(l.address), ''),
    'directions', nullif(trim(l.directions), ''),
    'pinned', l.pinned,
    'lat', case when l.pinned then l.lat end,
    'lng', case when l.pinned then l.lng end)
  from public.bookings b
  join public.listings l on l.id = b.listing_id
  where b.id = p_booking
    and b.status = 'confirmed'
    and public.is_active()
    and auth.uid() in (b.guest_id, b.host_id);
$$;
revoke all on function public.booking_place(uuid) from public, anon;
grant execute on function public.booking_place(uuid) to authenticated;
