-- Проверка радара и уведомлений на настоящей базе. Ничего не сохраняет:
-- всё делается в одном блоке, в конце блок намеренно падает с итогом — база откатывает изменения.
-- Запуск: Supabase → SQL Editor → вставить файл → Run. Итог — в тексте ошибки «ИТОГ: …».
do $$
declare
  g  uuid := '00000000-0000-4000-8000-0000000000a1';
  g2 uuid := '00000000-0000-4000-8000-0000000000a2';
  h  uuid := '00000000-0000-4000-8000-0000000000b1';
  d1 date := current_date + 10;
  d2 date := current_date + 13;
  bid uuid;
  imgs text[];
  descr text := 'Тестовое объявление для проверки радара: дом у озера, рядом пляж и магазин.';
  res text;
begin
  delete from auth.users where id in (g, g2, h);
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (g, 'radar-g@solnce.test', 'Гость Радар'), (g2, 'radar-g2@solnce.test', 'Гость Два'), (h, 'radar-h@solnce.test', 'Хозяин Тест')) as u(id, email, name);
  update public.profiles set onboarded = true where id in (g, g2, h);
  update public.profiles set role = 'host' where id = h;
  imgs := array[h::text || '/1.jpg', h::text || '/2.jpg', h::text || '/3.jpg'];

  -- радар гостя: Бостери, 2 гостя, до 6000 сом, даты d1–d2
  insert into public.radars (user_id, title, filters)
  values (g, 'Бостери', jsonb_build_object('query', 'бостери', 'guests', 2, 'priceMax', 6000, 'checkIn', d1, 'checkOut', d2));

  -- 1) опубликовано, но дорого → радар молчит; потом цена снизилась → «цена снизилась»
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values ('rt-l1', h, 'published', 'Хозяин Тест', 'Дом у озера Тест', 'Бостери', 7000, 4, 'house', 'beach', descr, imgs);
  update public.listings set price_per_night = 5500 where id = 'rt-l1';

  -- 2) даты были заняты → освободились → «освободились даты»
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, blocked_dates, scene, description, images)
  values ('rt-l2', h, 'published', 'Хозяин Тест', 'Коттедж у пляжа Тест', 'Бостери', 5000, 4, 'house', array[d1 + 1], 'beach', descr, imgs);
  update public.listings set blocked_dates = '{}' where id = 'rt-l2';

  -- 3) черновик → опубликован → «новое жильё»; не подходит по городу → молчит
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values ('rt-l3', h, 'draft', 'Хозяин Тест', 'Юрта в Бостери Тест', 'Бостери', 4000, 3, 'yurt', 'beach', descr, imgs),
         ('rt-l4', h, 'draft', 'Хозяин Тест', 'Квартира в Караколе Тест', 'Каракол', 3000, 3, 'apartment', 'city', descr, imgs);
  update public.listings set status = 'published' where id in ('rt-l3', 'rt-l4');

  -- 4) бронь гостя 2 на эти даты: запрос → хозяину; подтвердили → гостю 2; отменили → гостю 2 и радару
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('rt-l3', g2, h, 'Гость Два', d1, d2, 'pending') returning id into bid;
  update public.bookings set status = 'confirmed' where id = bid;
  update public.bookings set status = 'cancelled' where id = bid;

  -- 5) сообщение гостя → хозяину
  insert into public.messages (listing_id, guest_id, host_id, sender_id, body) values ('rt-l3', g, h, g, 'Здравствуйте! Свободно?');

  -- 6) модерация: сняли объявление → хозяину
  update public.listings set status = 'blocked', moderation = '{"reason": "тестовая причина"}' where id = 'rt-l4';

  -- 7) напоминание: заезд завтра
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('rt-l1', g, h, 'Гость Радар', current_date + 1, current_date + 3, 'confirmed');
  perform public.notify_trip_reminders();
  perform public.notify_trip_reminders(); -- повтор не дублирует

  select string_agg(format('%s:%s', case n.user_id when g then 'гость' when g2 then 'гость2' else 'хозяин' end, n.kind), ', ' order by n.created_at, n.kind)
    into res from public.notifications n where n.user_id in (g, g2, h);

  raise exception 'ИТОГ: % || ОЖИДАЛОСЬ (в любом порядке): гость:radar_price, гость:radar_dates (rt-l2), гость:radar_new (rt-l3), хозяин:booking_new, гость2:booking_confirmed, гость2:booking_cancelled, гость:radar_dates (rt-l3), хозяин:message, хозяин:moderation, хозяин:booking_new (бронь на завтра), гость:trip_reminder (1 раз)', res;
end $$;
