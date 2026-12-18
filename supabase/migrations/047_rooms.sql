-- 047: номера для пансионатов, гостевых домов, хостелов, гостиниц (docs/ROOMS_RESEARCH.md, этап 1).
-- У объявления — категории номеров (listings.rooms, JSON): «Стандарт 2-местный, 8 номеров», «Место в 6-местном, 12 мест».
-- Гость бронирует категорию и число номеров (мест): bookings.room_id + bookings.units.
-- База следит, чтобы в каждую ночь подтверждённых номеров + закрытых хозяином было не больше, чем всего в категории.
-- Объявления без категорий работают как раньше (одна бронь на даты).
-- Повторный запуск безопасен.

-- 1. Поля
alter table public.listings add column if not exists rooms jsonb not null default '[]'::jsonb;
alter table public.listings drop constraint if exists listings_rooms_shape;
alter table public.listings add constraint listings_rooms_shape
  check (jsonb_typeof(rooms) = 'array' and jsonb_array_length(rooms) <= 30 and pg_column_size(rooms) <= 200000);

-- Публикация: у объекта с номерами цена «от» — самая низкая по категориям; место в хостеле бывает дешевле 500 сом
alter table public.listings drop constraint if exists listings_publish_ready;
alter table public.listings add constraint listings_publish_ready check (
  status <> 'published' or (
    scene is not null and settlement <> '' and cardinality(images) >= 3
    and char_length(title) >= 10 and char_length(description) >= 40
    and (price_per_night >= 500 or (jsonb_array_length(rooms) > 0 and price_per_night >= 100))
  )
);

alter table public.bookings add column if not exists room_id text check (char_length(room_id) <= 64);
alter table public.bookings add column if not exists units smallint not null default 1 check (units between 1 and 100);

-- 2. Категория объявления по id
create or replace function public.listing_room(l public.listings, p_room text)
returns jsonb language sql immutable set search_path = public as $$
  select e from jsonb_array_elements(coalesce(l.rooms, '[]'::jsonb)) e where e->>'id' = p_room limit 1;
$$;
revoke all on function public.listing_room(public.listings, text) from public, anon, authenticated;

-- Проверка категорий при сохранении объявления: понятные числа и только у гостиничных типов
create or replace function public.listings_rooms_guard()
returns trigger language plpgsql set search_path = public as $$
declare r jsonb;
begin
  if jsonb_array_length(new.rooms) = 0 then return new; end if;
  if new.type not in ('pension', 'guesthouse', 'hostel', 'hotel', 'aparthotel', 'recreation') then
    raise exception 'Номера есть только у пансионатов, гостевых домов, хостелов, гостиниц и зон отдыха';
  end if;
  for r in select * from jsonb_array_elements(new.rooms) loop
    if coalesce(r->>'id', '') = '' or char_length(r->>'id') > 64
       or char_length(coalesce(r->>'name', '')) not between 2 and 80
       or coalesce(r->>'kind', '') not in ('room', 'bed')
       or jsonb_typeof(r->'count') <> 'number' or (r->>'count')::numeric not between 1 and 500
       or jsonb_typeof(r->'guests') <> 'number' or (r->>'guests')::numeric not between 1 and 30
       or jsonb_typeof(r->'price') <> 'number' or (r->>'price')::numeric not between 0 and 500000 then
      raise exception 'Проверьте категорию номеров «%»', left(coalesce(r->>'name', ''), 40);
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists listings_rooms_guard on public.listings;
create trigger listings_rooms_guard before insert or update of rooms, type on public.listings
  for each row execute function public.listings_rooms_guard();

-- 3. Сколько номеров категории занято в ночь: подтверждённые брони (кроме p_except) + закрытые хозяином
create or replace function public.room_used(l public.listings, p_room jsonb, p_day date, p_except uuid default null)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce((
    select sum(b.units)::int from public.bookings b
    where b.listing_id = l.id and b.room_id = p_room->>'id' and b.status = 'confirmed'
      and b.check_in <= p_day and p_day < b.check_out
      and (p_except is null or b.id <> p_except)
  ), 0)
  + coalesce((
    select sum((c->>'units')::int)::int from jsonb_array_elements(coalesce(p_room->'closures', '[]'::jsonb)) c
    where jsonb_typeof(c->'units') = 'number'
      and (c->>'from') <= to_char(p_day, 'YYYY-MM-DD') and to_char(p_day, 'YYYY-MM-DD') <= (c->>'to')
  ), 0);
$$;
revoke all on function public.room_used(public.listings, jsonb, date, uuid) from public, anon, authenticated;

-- Хватает ли номеров на все ночи
create or replace function public.room_fits(l public.listings, p_room jsonb, p_in date, p_out date, p_units int, p_except uuid default null)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare d date := p_in;
begin
  while d < p_out loop
    if public.room_used(l, p_room, d, p_except) + p_units > (p_room->>'count')::int then return false; end if;
    d := d + 1;
  end loop;
  return true;
end $$;
revoke all on function public.room_fits(public.listings, jsonb, date, date, int, uuid) from public, anon, authenticated;

-- 4. Новый запрос: те же проверки, что в 007, плюс категория номеров
create or replace function public.bookings_insert_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  l public.listings;
  r jsonb;
  people int;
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
  people := coalesce((new.guests->>'adults')::int, 0) + coalesce((new.guests->>'children')::int, 0);
  if coalesce((new.guests->>'adults')::int, 0) < 1 then raise exception 'Неверное число гостей'; end if;
  if exists (select 1 from unnest(l.blocked_dates) d where d >= new.check_in and d < new.check_out) then
    raise exception 'Даты заняты';
  end if;

  if jsonb_array_length(coalesce(l.rooms, '[]'::jsonb)) > 0 then
    -- объект с номерами: бронь только на категорию
    if new.room_id is null then raise exception 'Выберите номер'; end if;
    r := public.listing_room(l, new.room_id);
    if r is null then raise exception 'Такого номера больше нет — обновите страницу'; end if;
    if new.units > (r->>'count')::int then raise exception 'Столько номеров нет'; end if;
    if people > (r->>'guests')::int * new.units then raise exception 'Столько гостей не поместится в выбранных номерах'; end if;
    if not public.room_fits(l, r, new.check_in, new.check_out, new.units) then
      raise exception 'На эти даты столько свободных номеров нет';
    end if;
  else
    new.room_id := null;
    new.units := 1;
    if people > l.guests_max then raise exception 'Неверное число гостей'; end if;
  end if;
  return new;
end $$;

-- 5. Подтверждение: у номеров — сколько свободно в каждую ночь; у объявления целиком — как в 034
create or replace function public.bookings_busy_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  l public.listings;
  r jsonb;
begin
  if public.is_service() then return new; end if;
  if tg_op = 'UPDATE' and not (new.status = 'confirmed' and old.status is distinct from 'confirmed') then return new; end if;
  -- два одновременных подтверждения одного объявления идут по очереди
  perform pg_advisory_xact_lock(hashtext('booking:' || coalesce(new.listing_id, '')));
  if new.room_id is not null then
    -- новый запрос уже проверен в bookings_insert_guard; здесь — подтверждение хозяином
    if tg_op = 'INSERT' then return new; end if;
    select * into l from public.listings where id = new.listing_id;
    r := public.listing_room(l, new.room_id);
    if r is null then raise exception 'Этой категории номеров больше нет'; end if;
    if not public.room_fits(l, r, new.check_in, new.check_out, new.units, new.id) then
      raise exception 'На эти даты номеров этой категории уже не хватает — освободите номера или откажите';
    end if;
    return new;
  end if;
  if exists (
    select 1 from public.bookings b
    where b.listing_id = new.listing_id and b.id <> new.id and b.status = 'confirmed' and b.room_id is null
      and b.check_in < new.check_out and new.check_in < b.check_out
  ) then
    if tg_op = 'INSERT' then raise exception 'Даты заняты';
    else raise exception 'На эти даты уже есть подтверждённая бронь — сначала отмените её';
    end if;
  end if;
  return new;
end $$;

-- 6. Занятые даты объявления целиком: брони номеров не закрывают весь объект
create or replace function public.listing_busy_dates(p_listing text)
returns setof date language sql stable security definer set search_path = public as $$
  with l as (
    select id, blocked_dates from public.listings
    where id = p_listing and (status = 'published' or owner_id = auth.uid())
  )
  select d from l, unnest(l.blocked_dates) d where d >= current_date
  union
  select generate_series(greatest(b.check_in, current_date), b.check_out - 1, interval '1 day')::date
  from public.bookings b join l on l.id = b.listing_id
  where b.status = 'confirmed' and b.check_out > current_date and b.room_id is null
  order by 1;
$$;

-- Сколько номеров каждой категории занято подтверждёнными бронями по ночам (кто — не видно). Закрытые хозяином
-- номера сайт берёт из самого объявления (rooms[].closures).
create or replace function public.listing_room_busy(p_listing text)
returns table (room_id text, day date, used int) language sql stable security definer set search_path = public as $$
  select b.room_id, g.day::date, sum(b.units)::int
  from public.bookings b
  join public.listings l on l.id = b.listing_id and (l.status = 'published' or l.owner_id = auth.uid())
  cross join lateral generate_series(greatest(b.check_in, current_date), b.check_out - 1, interval '1 day') g(day)
  where b.listing_id = p_listing and b.room_id is not null and b.status = 'confirmed' and b.check_out > current_date
  group by b.room_id, g.day
  order by 1, 2;
$$;
revoke all on function public.listing_room_busy(text) from public;
grant execute on function public.listing_room_busy(text) to anon, authenticated;

-- 7. Сумма брони номеров: цена категории за сутки (особый период → выходные → обычная) × число номеров + уборка
create or replace function public.room_total(l public.listings, p_room jsonb, p_in date, p_out date, p_units int, p_offer uuid default null)
returns integer language plpgsql stable security definer set search_path = public as $$
declare
  d date;
  s jsonb;
  night numeric;
  offer_price integer;
  sum_n numeric := 0;
begin
  if p_in is null or p_out is null or p_out <= p_in then return 0; end if;
  if p_offer is not null then
    select price into offer_price from public.offers where id = p_offer and listing_id = l.id;
  end if;
  d := p_in;
  while d < p_out loop
    if offer_price is not null then
      night := offer_price;
    else
      night := null;
      if jsonb_typeof(p_room->'seasonalPrices') = 'array' then
        for s in select * from jsonb_array_elements(p_room->'seasonalPrices') loop
          if (s->>'from') <= to_char(d, 'YYYY-MM-DD') and to_char(d, 'YYYY-MM-DD') <= (s->>'to')
             and jsonb_typeof(s->'price') = 'number' and (s->>'price')::numeric > 0 then
            night := (s->>'price')::numeric;
            exit;
          end if;
        end loop;
      end if;
      if night is null and jsonb_typeof(p_room->'weekendPrice') = 'number' and (p_room->>'weekendPrice')::numeric > 0
         and extract(dow from d) in (5, 6) then
        night := (p_room->>'weekendPrice')::numeric;
      end if;
      night := coalesce(night, (p_room->>'price')::numeric, 0);
    end if;
    sum_n := sum_n + night * greatest(p_units, 1);
    d := d + 1;
  end loop;
  return least(round(sum_n + coalesce(l.cleaning_fee, 0)), 100000000)::int;
end $$;
revoke all on function public.room_total(public.listings, jsonb, date, date, int, uuid) from public, anon, authenticated;

create or replace function public.bookings_price_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare l public.listings;
begin
  if public.is_service() then return new; end if;
  select * into l from public.listings where id = new.listing_id;
  if new.room_id is not null then
    new.total := public.room_total(l, public.listing_room(l, new.room_id), new.check_in, new.check_out, new.units, new.offer_id);
  else
    new.total := public.booking_total(l, new.check_in, new.check_out, new.offer_id);
  end if;
  new.guest_name := coalesce(
    (select nullif(left(trim(full_name), 80), '') from public.profiles where id = new.guest_id), 'Гость');
  return new;
end $$;

-- 8. Витрина: те же поля, что в 030, и категории номеров в конце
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
         l.rooms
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

-- Проверка
select (select count(*) from information_schema.columns where table_name = 'listings' and column_name = 'rooms') as rooms_col,       -- 1
       (select count(*) from information_schema.columns where table_name = 'bookings' and column_name in ('room_id', 'units')) as booking_cols, -- 2
       (select count(*) from information_schema.columns where table_name = 'listings_public' and column_name = 'rooms') as view_rooms,  -- 1
       (select count(*) from pg_trigger where tgname = 'listings_rooms_guard') as rooms_trigger;                                          -- 1
