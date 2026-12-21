-- Удаление объявления (051) и «Убрать из списка» (052) — от лица пользователей, в рабочей базе.
-- Ничего не сохраняет: в конце блок падает с итогом, база всё откатывает.
-- Запуск: Supabase → SQL Editor → вставить файл → Run. Итог — в тексте ошибки «ИТОГ: …».
do $$
declare
  h  uuid := '00000000-0000-4000-8000-0000000000f1'; -- хозяин
  g1 uuid := '00000000-0000-4000-8000-0000000000f2'; -- гость с бронью
  g2 uuid := '00000000-0000-4000-8000-0000000000f3'; -- гость только с вопросом
  lid text := 'l-gone-test';
  b1 uuid; n int; r record; res text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (h, 'gone-h@solnce.test', 'ТЕСТ Хозяин'), (g1, 'gone-g1@solnce.test', 'ТЕСТ Гость Один'), (g2, 'gone-g2@solnce.test', 'ТЕСТ Гость Два')) as u(id, email, name);
  update public.profiles set onboarded = true, phone = '+99655500001' || right(id::text, 1), phone_verified_at = now() where id in (h, g1, g2);
  update public.profiles set role = 'host' where id = h;
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, lat, lng, description, images)
  values (lid, h, 'published', 'ТЕСТ Хозяин', 'ТЕСТ Дом у озера', 'Бостери', 4000, 4, 'house', 'beach', 42.64, 77.17,
    'Дом у озера для проверки удаления объявления: двор, терраса и свой пляж.', array[h::text || '/1.jpg', h::text || '/2.jpg', h::text || '/3.jpg']);

  -- 1. Гость бронирует и пишет; второй гость только спрашивает
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.bookings (listing_id, host_id, check_in, check_out, total, guests)
    values (lid, h, current_date + 30, current_date + 32, 8000, '{"adults":2,"children":0,"pets":0}') returning id into b1;
  insert into public.messages (listing_id, guest_id, body) values (lid, g1, 'Предоплату отправил');
  select * into r from public.bookings where id = b1;
  res := res || case when r.listing_ref = lid and r.listing_title = 'ТЕСТ Дом у озера' and r.listing_city = 'Бостери' and r.listing_photo is not null then '1 снимок ✓; ' else '1 снимок=ПЛОХО; ' end;
  begin
    insert into public.booking_hidden (booking_id) values (b1);
    res := res || '2 скрыл действующую=ПЛОХО; ';
  exception when others then res := res || '2 действующую не скрыть ✓; ';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  insert into public.messages (listing_id, guest_id, body) values (lid, g2, 'Есть ли парковка?');

  -- 3. Хозяин подтверждает и скрывает объявление: чат действует
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  update public.bookings set status = 'confirmed' where id = b1;
  update public.listings set status = 'hidden' where id = lid;
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  begin
    insert into public.messages (listing_id, guest_id, body) values (lid, g1, 'Мы приедем вечером');
    res := res || '3 скрытое: чат открыт ✓; ';
  exception when others then res := res || '3 скрытое: чат закрыт=ПЛОХО (' || sqlerrm || '); ';
  end;

  -- 4. Хозяин удаляет объявление
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  delete from public.listings where id = lid;
  get diagnostics n = row_count;
  res := res || case when n = 1 then '4 удалено ✓; ' else '4 не удалилось=ПЛОХО; ' end;
  select count(*) into n from public.messages where listing_id = lid;
  res := res || case when n = 2 then '5 хозяин видит переписку ✓; ' else '5 хозяин видит ' || n || '=ПЛОХО; ' end;
  begin
    insert into public.booking_hidden (booking_id) values (b1);
    res := res || '6 хозяин скрыл чужую поездку=ПЛОХО; ';
  exception when others then res := res || '6 хозяину скрыть нельзя ✓; ';
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  select * into r from public.bookings where id = b1;
  res := res || case when r.status = 'cancelled' and r.cancelled_by = 'host' and r.listing_id is null and r.listing_ref = lid and r.listing_title = 'ТЕСТ Дом у озера' then '7 бронь отменена, снимок цел ✓; ' else '7 бронь=ПЛОХО; ' end;
  select count(*) into n from public.messages where listing_id = lid and guest_id = g1;
  res := res || case when n = 2 then '8 переписка цела ✓; ' else '8 переписка ' || n || '=ПЛОХО; ' end;
  begin
    insert into public.messages (listing_id, guest_id, body) values (lid, g1, 'Верните деньги');
    res := res || '9 написал в удалённое=ПЛОХО; ';
  exception when others then res := res || '9 только чтение ✓ (' || sqlerrm || '); ';
  end;

  -- 10. Гость убирает поездку и возвращает
  insert into public.booking_hidden (booking_id) values (b1) on conflict (user_id, booking_id) do nothing;
  insert into public.booking_hidden (booking_id) values (b1) on conflict (user_id, booking_id) do nothing;
  select count(*) into n from public.booking_hidden;
  res := res || case when n = 1 then '10 убрал ✓; ' else '10 убрал=ПЛОХО; ' end;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  select count(*) into n from public.bookings where id = b1;
  res := res || case when n = 1 then '11 у хозяина бронь есть ✓; ' else '11 у хозяина пропала=ПЛОХО; ' end;
  select count(*) into n from public.booking_hidden;
  res := res || case when n = 0 then '12 хозяин не видит скрытие ✓; ' else '12 видит=ПЛОХО; ' end;
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  delete from public.booking_hidden where booking_id = b1;
  get diagnostics n = row_count;
  res := res || case when n = 1 then '13 вернул ✓; ' else '13 вернуть=ПЛОХО; ' end;
  execute 'reset role';
  select count(*) into n from public.messages where listing_id = lid and guest_id = g2;
  res := res || case when n = 0 then '14 чат без брони стёрт ✓' else '14 чат без брони остался=ПЛОХО' end;

  raise exception 'ИТОГ: %', res;
end $$;
