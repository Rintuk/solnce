-- 025: радар — те же подборки и удобства, что в поиске на сайте (9 декабря 2026)
--  · кружки: «Горящие» (hot) — свободно в ближайшие 7 дней; «Коттеджи» (villa) — house/villa;
--    «Квартиры» (bungalow) — apartment; «Отели» (overwater) — пансионат или гостевой дом;
--    «С бассейном» и «Серф-лоджи» из поиска убраны (старые радары с ними — по удобству / не срабатывают)
--  · удобство «Барбекю-зона» (bbq_area) — есть и у тех, кто отметил «Мангал» (bbq) в занятиях рядом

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
  if cat = 'villa' and l.type not in ('villa', 'house') then return false; end if;
  if cat = 'bungalow' and l.type <> 'apartment' then return false; end if;
  if cat = 'overwater' and not (l.area = 'resort' or l.type = 'guesthouse') then return false; end if;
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
