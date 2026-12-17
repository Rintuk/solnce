-- 041: новые типы жилья (17 декабря 2026)
--  Квартира, Таунхаус, Коттедж/Дом, Юрта, Палатка, Гостиница, Гостевой дом, Апарт-отель, Пансионат, Зона отдыха, Хостел.
--  Прежние «Вилла», «Эко-дом», «Бунгало» → «Коттедж/Дом» (в объявлениях и в фильтрах радаров).
--  Радар: «Коттеджи» = дом и таунхаус; «Отели» = гостиница, апарт-отель, пансионат, гостевой дом, хостел
--  и жильё в пансионате (кроме квартир и домов). Остальное в radar_matches — как в 037. Повторный запуск безопасен.

update public.listings set type = 'house' where type in ('villa', 'eco', 'bungalow');

do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.listings'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%type%apartment%'
  loop
    execute format('alter table public.listings drop constraint %I', c);
  end loop;
end $$;
alter table public.listings add constraint listings_type_check check (type in
  ('apartment', 'townhouse', 'house', 'yurt', 'tent', 'hotel', 'guesthouse', 'aparthotel', 'pension', 'recreation', 'hostel'));

update public.radars
set filters = jsonb_set(filters, '{types}', coalesce((
  select jsonb_agg(distinct case when t in ('villa', 'eco', 'bungalow') then 'house' else t end)
  from jsonb_array_elements_text(filters->'types') t), '[]'::jsonb))
where jsonb_typeof(filters->'types') = 'array' and filters->'types' ?| array['villa', 'eco', 'bungalow'];

create or replace function public.radar_matches(r public.radars, l public.listings)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  f jsonb := r.filters;
  q text := lower(trim(coalesce(f->>'query', '')));
  hay text;
  cat text := f->>'category';
  ci date; co date;
  need int;
  i int;
  soon boolean := false;
  want text[];
begin
  if not r.active or l.status <> 'published' or l.owner_id = r.user_id then return false; end if;
  if q <> '' then
    hay := lower(concat_ws(' ', l.title, l.settlement, 'кыргызстан', l.resort,
             case l.area when 'private' then 'частный сектор' when 'resort' then 'пансионат' end));
    if position(q in hay) = 0 then return false; end if;
  end if;
  if cat = 'beachfront' and l.beach_distance_m > 100 then return false; end if;
  if cat = 'villa' and l.type not in ('house', 'townhouse') then return false; end if;
  if cat = 'bungalow' and l.type <> 'apartment' then return false; end if;
  -- «Отели»: гостиницы, апарт-отели, пансионаты, гостевые дома, хостелы и жильё в пансионате (квартиры и дома — в своих подборках)
  if cat = 'overwater' and not (l.type in ('hotel', 'aparthotel', 'pension', 'guesthouse', 'hostel') or (l.area = 'resort' and l.type not in ('apartment', 'house', 'townhouse'))) then return false; end if;
  if cat = 'pool' and not ('private_pool' = any (l.amenities)) then return false; end if;
  if cat = 'surf' then return false; end if;
  if cat = 'hot' then
    need := greatest(2, coalesce(l.min_nights, 1));
    for i in 0..6 loop
      if public.listing_free(l, current_date + i, current_date + i + need) then soon := true; exit; end if;
    end loop;
    if not soon then return false; end if;
  end if;
  if (f ? 'priceMin') and jsonb_typeof(f->'priceMin') = 'number' and l.price_per_night < (f->>'priceMin')::numeric then return false; end if;
  if (f ? 'priceMax') and jsonb_typeof(f->'priceMax') = 'number' and l.price_per_night > (f->>'priceMax')::numeric then return false; end if;
  if jsonb_typeof(f->'types') = 'array' and jsonb_array_length(f->'types') > 0
     and not (f->'types') ? l.type then return false; end if;
  if jsonb_typeof(f->'amenities') = 'array' and jsonb_array_length(f->'amenities') > 0 then
    want := array(select jsonb_array_elements_text(f->'amenities'));
    if 'bbq_area' = any (want) and 'bbq' = any (l.experiences) then
      want := array_remove(want, 'bbq_area');
    end if;
    if not (want <@ l.amenities) then return false; end if;
  end if;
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

-- проверка: старых типов не осталось, правило типов новое
select (select count(*) from public.listings where type in ('villa', 'eco', 'bungalow')) as old_types_left,
       (select string_agg(type || '=' || n, ', ' order by n desc) from (select type, count(*) n from public.listings group by type) x) as types_now,
       (select pg_get_constraintdef(oid) from pg_constraint where conname = 'listings_type_check') ilike '%hostel%' as check_ok,
       (select prosrc from pg_proc where proname = 'radar_matches') ilike '%townhouse%' as radar_ok;
