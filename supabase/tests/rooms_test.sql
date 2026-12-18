-- Тест 047: номера. Ничего не сохраняет: в конце блок падает с итогом, база всё откатывает.
-- Запуск: Supabase → SQL Editor → вставить файл → Run. Итог — в тексте ошибки «ИТОГ: …».
do $$
declare
  h  uuid := '00000000-0000-4000-8000-0000000000d1';
  g1 uuid := '00000000-0000-4000-8000-0000000000d2';
  g2 uuid := '00000000-0000-4000-8000-0000000000d3';
  g3 uuid := '00000000-0000-4000-8000-0000000000d4';
  d1 date := date '2027-03-01'; -- понедельник
  descr text := 'Тестовый гостевой дом для проверки номеров: у озера, завтраки, парковка.';
  imgs text[];
  b1 uuid; b2 uuid; b3 uuid; n int; t text; res text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (h, 'rooms-h@solnce.test', 'Хозяин Номера'), (g1, 'rooms-g1@solnce.test', 'Гость Один'), (g2, 'rooms-g2@solnce.test', 'Гость Два'), (g3, 'rooms-g3@solnce.test', 'Гость Три')) as u(id, email, name);
  update public.profiles set onboarded = true, phone_verified_at = now() where id in (h, g1, g2, g3);
  update public.profiles set role = 'host' where id = h;
  imgs := array[h::text || '/1.jpg', h::text || '/2.jpg', h::text || '/3.jpg'];

  -- номера у дома целиком — нельзя
  begin
    insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images, rooms)
    values ('rt-bad', h, 'draft', 'Хозяин', 'Дом целиком Тест', 'Бостери', 3000, 4, 'house', 'beach', descr, imgs,
            '[{"id":"r1","name":"Стандарт","kind":"room","count":2,"guests":2,"price":3000}]');
    res := res || 'дом с номерами=ПРОШЛО(плохо); ';
  exception when others then res := res || 'дом с номерами=запрет ✓; ';
  end;

  -- гостевой дом: «Стандарт» 3 номера (1 закрыт на 01.03), места в хостельном номере 4 шт. Цена «от» 800 — публикуется
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images, rooms)
  values ('rt-l1', h, 'published', 'Хозяин', 'Гостевой дом Тест', 'Бостери', 800, 10, 'guesthouse', 'beach', descr, imgs,
          jsonb_build_array(
            jsonb_build_object('id', 'std', 'name', 'Стандарт', 'kind', 'room', 'count', 3, 'guests', 2, 'beds', 1, 'price', 3000, 'weekendPrice', 3500, 'meals', 'none', 'images', '[]'::jsonb, 'amenities', '[]'::jsonb,
                               'closures', jsonb_build_array(jsonb_build_object('id', 'c1', 'from', '2027-03-01', 'to', '2027-03-01', 'units', 1))),
            jsonb_build_object('id', 'bed', 'name', 'Место', 'kind', 'bed', 'count', 4, 'guests', 1, 'beds', 1, 'price', 800, 'meals', 'none', 'images', '[]'::jsonb, 'amenities', '[]'::jsonb)));
  res := res || 'опубликовано от 800 ✓; ';

  -- гость 1: 2 «Стандарта» пн–ср → 3000 × 2 × 2 = 12000 (присланную сумму 1 база заменит)
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests, room_id, units)
    values ('rt-l1', h, d1, d1 + 2, 1, '{"adults":4,"children":0,"pets":0}', 'std', 2) returning id into b1;
  execute 'reset role';
  select total::text into t from public.bookings where id = b1;
  res := res || 'сумма=' || t || ' (ждём 12000); ';

  -- гость 2: тоже 2 «Стандарта» — запрос можно (подтверждённых пока нет)
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests, room_id, units)
    values ('rt-l1', h, d1, d1 + 2, 1, '{"adults":2,"children":0,"pets":0}', 'std', 2) returning id into b2;
  -- без номера — нельзя
  begin
    insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests) values ('rt-l1', h, d1, d1 + 2, 1, '{"adults":1,"children":0,"pets":0}');
    res := res || 'без номера=ПРОШЛО(плохо); ';
  exception when others then res := res || 'без номера=' || sqlerrm || ' ✓; ';
  end;
  -- 3 гостя в 1 номер на двоих — нельзя
  begin
    insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests, room_id, units) values ('rt-l1', h, d1 + 5, d1 + 6, 1, '{"adults":3,"children":0,"pets":0}', 'std', 1);
    res := res || 'лишние гости=ПРОШЛО(плохо); ';
  exception when others then res := res || 'лишние гости=запрет ✓; ';
  end;
  -- 3 номера на 01.03, когда 1 закрыт — нельзя
  begin
    insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests, room_id, units) values ('rt-l1', h, d1, d1 + 1, 1, '{"adults":2,"children":0,"pets":0}', 'std', 3);
    res := res || 'закрытый номер=ПРОШЛО(плохо); ';
  exception when others then res := res || 'закрытый номер=запрет ✓; ';
  end;
  execute 'reset role';

  -- хозяин подтверждает гостя 1 — можно; гостя 2 — уже не хватает (2 + 2 > 3)
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  update public.bookings set status = 'confirmed' where id = b1;
  get diagnostics n = row_count;
  res := res || 'подтверждение 1=' || n || ' (ждём 1); ';
  begin
    update public.bookings set status = 'confirmed' where id = b2;
    res := res || 'подтверждение 2=ПРОШЛО(плохо); ';
  exception when others then res := res || 'подтверждение 2=запрет ✓; ';
  end;
  execute 'reset role';

  -- занятость: номера видны по категориям, объект целиком не закрыт
  perform set_config('request.jwt.claims', json_build_object('sub', g3, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select string_agg(room_id || ':' || day || '=' || used, ',' order by day) into t from public.listing_room_busy('rt-l1');
  res := res || 'занято=' || coalesce(t, '-') || ' (ждём std 01.03=2, 02.03=2); ';
  select count(*) into n from public.listing_busy_dates('rt-l1');
  res := res || 'объект закрыт дней=' || n || ' (ждём 0); ';
  -- гость 3: 4 места на пт–вс → 800 × 4 × 2 = 6400
  insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests, room_id, units)
    values ('rt-l1', h, d1 + 4, d1 + 6, 1, '{"adults":4,"children":0,"pets":0}', 'bed', 4) returning id into b3;
  -- 1 «Стандарт» на 02.03: свободен 1 (3 − 2 подтверждённых) — можно
  insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests, room_id, units)
    values ('rt-l1', h, d1 + 1, d1 + 2, 1, '{"adults":2,"children":0,"pets":0}', 'std', 1);
  execute 'reset role';
  select total::text into t from public.bookings where id = b3;
  res := res || 'места=' || t || ' (ждём 6400); ';

  raise exception 'ИТОГ: %', res;
end $$;
