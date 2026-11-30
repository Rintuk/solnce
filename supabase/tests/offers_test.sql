-- Проверка «Спроса рядом» и предложений хозяев. Ничего не сохраняет: в конце блок падает с итогом и база всё откатывает.
-- Запуск: Supabase → SQL Editor → вставить файл → Run. Итог — в тексте ошибки «ИТОГ: …».
do $$
declare
  g  uuid := '00000000-0000-4000-8000-0000000000a1';
  g2 uuid := '00000000-0000-4000-8000-0000000000a2';
  h  uuid := '00000000-0000-4000-8000-0000000000b1';
  d1 date := current_date + 10;
  d2 date := current_date + 13;
  imgs text[];
  descr text := 'Тестовое объявление для проверки спроса рядом: дом у озера, рядом пляж.';
  rid uuid; rid2 uuid; rid3 uuid; oid uuid;
  n int; reason text; res text := '';
  err text;
begin
  delete from auth.users where id in (g, g2, h);
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (g, 'offer-g@solnce.test', 'Гость Один'), (g2, 'offer-g2@solnce.test', 'Гость Два'), (h, 'offer-h@solnce.test', 'Хозяин Тест')) as u(id, email, name);
  update public.profiles set onboarded = true where id in (g, g2, h);
  update public.profiles set role = 'host' where id = h;
  imgs := array[h::text || '/1.jpg', h::text || '/2.jpg', h::text || '/3.jpg'];

  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values ('ot-l1', h, 'published', 'Хозяин Тест', 'Дом у озера Тест', 'Бостери', 6000, 4, 'house', 'beach', descr, imgs),
         ('ot-l2', h, 'published', 'Хозяин Тест', 'Квартира в Караколе Тест', 'Каракол', 6000, 4, 'apartment', 'city', descr, imgs);

  -- гость 1: бюджет 5000 (6000 дороже на 20% — «почти»), гость 2: бюджет 4000 (дороже на 50% — не показываем),
  -- гость 1 ещё: бюджет 7000 (подходит полностью — не «почти»), гость 2: Бостери без бюджета, но даты заняты — «почти» по датам
  insert into public.radars (user_id, title, filters) values (g, 'r1', jsonb_build_object('query', 'Бостери', 'guests', 2, 'priceMax', 5000, 'checkIn', d1, 'checkOut', d2)) returning id into rid;
  insert into public.radars (user_id, title, filters) values (g2, 'r2', jsonb_build_object('query', 'бостери', 'guests', 2, 'priceMax', 4000));
  insert into public.radars (user_id, title, filters) values (g, 'r3', jsonb_build_object('query', 'бостери', 'priceMax', 7000));
  update public.listings set blocked_dates = array[d1 + 30] where id = 'ot-l1';
  insert into public.radars (user_id, title, filters) values (g2, 'r4', jsonb_build_object('query', 'Бостери', 'checkIn', d1 + 29, 'checkOut', d1 + 32)) returning id into rid3;
  -- скрытый от хозяев радар
  insert into public.radars (user_id, title, filters, share_with_hosts) values (g2, 'r5', jsonb_build_object('query', 'Бостери', 'priceMax', 5500), false);

  -- хозяин смотрит «Спрос рядом»
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.demand_for_host();
  res := res || 'спрос=' || n || ' (ожид. 2); ';
  select string_agg(d.reason, ',' order by d.reason) into reason from public.demand_for_host() d;
  res := res || 'причины=' || coalesce(reason, '-') || ' (ожид. dates,price); ';

  -- предложение: дороже обычной — нельзя
  begin
    perform public.make_offer(rid, 'ot-l1', 6500, null);
    res := res || 'дороже=ПРОШЛО(плохо); ';
  exception when others then res := res || 'дороже=запрет ✓; ';
  end;
  -- нормальное предложение
  oid := public.make_offer(rid, 'ot-l1', 4800, 'Ждём!');
  res := res || 'предложение=' || (oid is not null) || '; ';
  -- повтор — нельзя
  begin
    perform public.make_offer(rid, 'ot-l1', 4700, null);
    res := res || 'повтор=ПРОШЛО(плохо); ';
  exception when others then res := res || 'повтор=запрет ✓; ';
  end;
  -- чужим объявлением — нельзя (переключаемся на гостя)
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  begin
    perform public.make_offer(rid, 'ot-l1', 4000, null);
    res := res || 'не хозяин=ПРОШЛО(плохо); ';
  exception when others then res := res || 'не хозяин=запрет ✓; ';
  end;
  -- гость 2 не видит чужое предложение
  select count(*) into n from public.offers;
  res := res || 'гость2 видит предложений=' || n || ' (ожид. 0); ';
  -- гость 1 видит своё
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  select count(*) into n from public.offers;
  res := res || 'гость1 видит=' || n || ' (ожид. 1); ';
  execute 'reset role';

  select count(*) into n from public.notifications where user_id = g and kind = 'offer';
  res := res || 'уведомление гостю=' || n || ' (ожид. 1); ';

  -- хозяин отзывает; бронь по отозванному — нельзя; предлагает снова на 3 часа
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    perform public.withdraw_offer(oid);
    res := res || 'отзыв чужим=ПРОШЛО(плохо); ';
  exception when others then res := res || 'отзыв чужим=запрет ✓; ';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  perform public.withdraw_offer(oid);
  execute 'reset role';
  select status into reason from public.offers where id = oid;
  res := res || 'после отзыва=' || reason || '; ';
  begin
    insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, total, offer_id)
    values ('ot-l1', g, h, 'Гость Один', d1, d2, 14400, oid);
    res := res || 'бронь по отозванному=ПРОШЛО(плохо); ';
  exception when others then res := res || 'бронь по отозванному=запрет ✓; ';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  oid := public.make_offer(rid, 'ot-l1', 4900, null, 3);
  execute 'reset role';
  select round(extract(epoch from expires_at - now()) / 3600) into n from public.offers where id = oid;
  res := res || 'снова на 3 ч, осталось часов=' || n || '; ';

  -- бронь по предложению на другие даты — нельзя; на даты предложения — можно, предложение принято
  begin
    insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, total, offer_id)
    values ('ot-l1', g, h, 'Гость Один', d1 + 1, d2 + 1, 14400, oid);
    res := res || 'другие даты=ПРОШЛО(плохо); ';
  exception when others then res := res || 'другие даты=запрет ✓; ';
  end;
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, total, offer_id)
  values ('ot-l1', g, h, 'Гость Один', d1, d2, 14400, oid);
  select status into reason from public.offers where id = oid;
  res := res || 'статус после брони=' || reason || ' (ожид. accepted)';

  raise exception 'ИТОГ: %', res;
end $$;
