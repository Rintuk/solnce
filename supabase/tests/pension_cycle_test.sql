-- Полный цикл «пансионат с номерами» в рабочей базе — всё от лица пользователей (права, проверки, уведомления).
-- Ничего не сохраняет: в конце блок падает с итогом, база всё откатывает.
-- Запуск: Supabase → SQL Editor → вставить файл → Run. Итог — в тексте ошибки «ИТОГ: …».
do $$
declare
  h  uuid := '00000000-0000-4000-8000-0000000000e1'; -- хозяин пансионата
  g1 uuid := '00000000-0000-4000-8000-0000000000e2'; -- гость: 2 номера
  g2 uuid := '00000000-0000-4000-8000-0000000000e3'; -- гость: хочет больше, чем осталось
  x  uuid := '00000000-0000-4000-8000-0000000000e4'; -- чужой хозяин
  lid text := 'l-cycle-test';
  d1 date := current_date + 30;
  b1 uuid; b2 uuid; n int; t text; res text := '';
  rr jsonb := jsonb_build_array(
    jsonb_build_object('id', 'std', 'name', 'Стандарт 2-местный', 'kind', 'room', 'count', 3, 'guests', 2, 'beds', 1, 'price', 4000, 'meals', 'breakfast', 'images', '[]'::jsonb, 'amenities', '[]'::jsonb),
    jsonb_build_object('id', 'fam', 'name', 'Семейный', 'kind', 'room', 'count', 1, 'guests', 4, 'beds', 2, 'price', 7000, 'meals', 'full', 'images', '[]'::jsonb, 'amenities', '[]'::jsonb));
begin
  -- 0. Люди: как после регистрации и подтверждения номера
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (h, 'cycle-h@solnce.test', 'ТЕСТ Хозяин'), (g1, 'cycle-g1@solnce.test', 'ТЕСТ Гость Один'),
               (g2, 'cycle-g2@solnce.test', 'ТЕСТ Гость Два'), (x, 'cycle-x@solnce.test', 'ТЕСТ Чужой')) as u(id, email, name);
  update public.profiles set onboarded = true, phone = '+99655500000' || right(id::text, 1), phone_verified_at = now() where id in (h, g1, g2, x);
  update public.profiles set role = 'host' where id in (h, x);

  -- 1. Хозяин создаёт черновик пансионата
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values (lid, h, 'draft', 'ТЕСТ Хозяин', '', '', 0, 2, 'pension', null, '', '{}');
  res := res || '1 черновик ✓; ';

  -- 2. Публикация пустого — нельзя
  begin
    update public.listings set status = 'published' where id = lid;
    res := res || '2 пустой опубликован=ПЛОХО; ';
  exception when others then res := res || '2 пустой не публикуется ✓; ';
  end;

  -- 3. Заполняет: место, фото, описание, номера; цена «от» — самая низкая (4000), вместимость по номерам
  update public.listings set title = 'ТЕСТ Пансионат «Цикл»', settlement = 'Бостери', scene = 'beach', lat = 42.64, lng = 77.17,
    description = 'Пансионат на первой линии: корпуса, столовая, свой пляж. Проверка полного цикла бронирования.',
    images = array[h::text || '/1.jpg', h::text || '/2.jpg', h::text || '/3.jpg'],
    rooms = rr, price_per_night = 4000, guests_max = 10, status = 'published'
   where id = lid;
  get diagnostics n = row_count;
  res := res || '3 опубликован=' || n || ' (ждём 1); ';

  -- 4. Чужой хозяин не может менять номера
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  update public.listings set rooms = '[]' where id = lid;
  get diagnostics n = row_count;
  res := res || '4 чужой изменил=' || n || ' (ждём 0); ';

  -- 5. Гость видит пансионат в витрине с номерами
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  select jsonb_array_length(rooms) into n from public.listings_public where id = lid;
  res := res || '5 в витрине категорий=' || coalesce(n::text, 'НЕТ') || ' (ждём 2); ';

  -- 6. Гость 1 бронирует 2 «Стандарта» на 3 суток → 4000 × 2 × 3 = 24000 (присланную сумму база заменит)
  insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests, room_id, units, message)
    values (lid, h, d1, d1 + 3, 1, '{"adults":4,"children":0,"pets":0}', 'std', 2, 'ТЕСТ: приедем вечером') returning id into b1;
  select total::text into t from public.bookings where id = b1;
  res := res || '6 сумма=' || t || ' (ждём 24000); ';
  execute 'reset role';
  select count(*) into n from public.notifications where user_id = h and kind = 'booking_new';
  res := res || 'хозяину уведомлений=' || n || ' (ждём 1); ';

  -- 7. Гость 2 тоже просит 2 «Стандарта» на эти даты — запрос можно (подтверждённых нет)
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests, room_id, units)
    values (lid, h, d1 + 1, d1 + 2, 1, '{"adults":2,"children":0,"pets":0}', 'std', 2) returning id into b2;
  -- гость не может подтвердить сам
  begin
    update public.bookings set status = 'confirmed' where id = b2;
    get diagnostics n = row_count;
    res := res || '7 гость подтвердил сам=' || n || ' (ждём 0); ';
  exception when others then res := res || '7 гость сам не подтвердит ✓; ';
  end;

  -- 8. Хозяин подтверждает гостя 1, второго подтвердить уже нельзя (2 + 2 > 3)
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  update public.bookings set status = 'confirmed' where id = b1;
  get diagnostics n = row_count;
  res := res || '8 подтверждена=' || n || ' (ждём 1); ';
  begin
    update public.bookings set status = 'confirmed' where id = b2;
    res := res || 'вторая подтверждена=ПЛОХО; ';
  exception when others then res := res || 'вторая — «' || left(sqlerrm, 40) || '…» ✓; ';
  end;
  execute 'reset role';
  select count(*) into n from public.notifications where user_id = g1 and kind = 'booking_confirmed';
  res := res || 'гостю «подтверждена»=' || n || ' (ждём 1); ';

  -- 9. Свободные номера: «Стандарт» занят 2 из 3 на три ночи, «Семейный» свободен; объект целиком не закрыт
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.listing_room_busy(lid) where room_id = 'std' and used = 2;
  res := res || '9 занятых ночей std=' || n || ' (ждём 3); ';
  select count(*) into n from public.listing_busy_dates(lid);
  res := res || 'объект закрыт дней=' || n || ' (ждём 0); ';
  -- новый запрос на 2 «Стандарта» в эти даты — нельзя, на 1 — можно, «Семейный» — можно
  begin
    insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests, room_id, units)
      values (lid, h, d1, d1 + 1, 1, '{"adults":2,"children":0,"pets":0}', 'std', 2);
    res := res || 'лишние номера=ПЛОХО; ';
  exception when others then res := res || 'лишние номера=запрет ✓; ';
  end;
  insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests, room_id, units)
    values (lid, h, d1, d1 + 1, 1, '{"adults":4,"children":0,"pets":0}', 'fam', 1);
  res := res || 'семейный ✓; ';

  -- 10. Гость 2 отменяет свой запрос
  update public.bookings set status = 'cancelled' where id = b2;
  get diagnostics n = row_count;
  res := res || '10 гость отменил=' || n || ' (ждём 1); ';
  execute 'reset role';

  -- 11. Хозяин закрывает последний «Стандарт» на эти даты (гости не через Uplace) — новый запрос не пройдёт
  update public.listings set rooms = jsonb_set(rooms, '{0,closures}',
    jsonb_build_array(jsonb_build_object('id', 'c1', 'from', to_char(d1, 'YYYY-MM-DD'), 'to', to_char(d1 + 2, 'YYYY-MM-DD'), 'units', 1)))
   where id = lid;
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests, room_id, units)
      values (lid, h, d1, d1 + 1, 1, '{"adults":2,"children":0,"pets":0}', 'std', 1);
    res := res || '11 закрытый=ПЛОХО; ';
  exception when others then res := res || '11 закрытый номер=запрет ✓; ';
  end;
  execute 'reset role';

  raise exception 'ИТОГ: %', res;
end $$;
