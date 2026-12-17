-- Тест 046: сумма и имя гостя считаются базой. Всё откатывается.
do $$
declare
  res text := '';
  lid text := 'l-3d37702ef24d4ecc830136d62afac8d2';
  host uuid := '00000000-0000-4000-8000-0000000ce002';
  g2 uuid := '00000000-0000-4000-8000-0000000ce003';
  rid uuid; oid uuid; bid uuid; t text;
begin
  -- объявление: 3000 обычная, 3500 выходные, уборка 500, особая цена 5000 на 10.01.2027 (воскресенье)
  update public.listings set images = array['https://example.com/1.jpg','https://example.com/2.jpg','https://example.com/3.jpg'],
    lat = 42.49, lng = 78.39, scene = 'mountains', status = 'published', weekend_price = 3500, cleaning_fee = 500,
    seasonal_prices = '[{"from":"2027-01-10","to":"2027-01-10","price":5000,"label":"ТЕСТ"}]'::jsonb
   where id = lid;

  -- гость: пт 08.01 – пн 11.01 → 3500 + 3500 + 5000 + 500 = 12500
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.bookings (listing_id, host_id, check_in, check_out, total, guest_name)
    values (lid, host, date '2027-01-08', date '2027-01-11', 1, 'Поддержка Uplace') returning id into bid;
  execute 'reset role';
  select total || ' / ' || guest_name into t from public.bookings where id = bid;
  res := res || 'обычная: ' || t || ' (ждём 12500 / Тест Гость Два)';

  -- по предложению: 2600 × 2 + 500 = 5700
  select id into rid from public.radars where user_id = g2 and active limit 1;
  update public.radars set filters = filters || '{"priceMax": 2500}'::jsonb where id = rid;
  perform set_config('request.jwt.claims', json_build_object('sub', host, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  oid := public.make_offer(rid, lid, 2600, 'ТЕСТ', 24);
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.bookings (listing_id, host_id, check_in, check_out, total, offer_id)
    values (lid, host, date '2027-02-01', date '2027-02-03', 99999, oid) returning id into bid;
  execute 'reset role';
  select total::text into t from public.bookings where id = bid;
  res := res || '; по предложению: ' || t || ' (ждём 5700)';

  select body into t from public.notifications where user_id = host and kind = 'booking_new' order by created_at desc limit 1;
  res := res || '; хозяину: ' || coalesce(t, 'НЕТ');

  raise exception 'ИТОГ: %', res;
end $$;
