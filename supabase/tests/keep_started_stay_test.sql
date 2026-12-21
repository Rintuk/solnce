-- Удаление объявления во время проживания (054). Ничего не сохраняет: в конце блок падает с итогом, база всё откатывает.
do $$
declare
  h uuid := '00000000-0000-4000-8000-0000000000f6';
  g uuid := '00000000-0000-4000-8000-0000000000f7';
  b_live uuid; b_today uuid; b_next uuid; b_ask uuid; b_pend uuid; n int; t text; res text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (h, 'ks-h@solnce.test', 'ТЕСТ Хозяин'), (g, 'ks-g@solnce.test', 'ТЕСТ Гость')) as u(id, email, name);
  update public.profiles set onboarded = true, phone = '+996555000099', phone_verified_at = now() where id = h;
  update public.profiles set onboarded = true where id = g;
  update public.profiles set role = 'host' where id = h;
  insert into public.listings (id, owner_id, status, title) values ('l-ks', h, 'draft', 'ТЕСТ Дом с гостями');
  -- служебная вставка: статусы сразу, без проверок дат
  insert into public.bookings (listing_id, guest_id, host_id, check_in, check_out, status) values ('l-ks', g, h, current_date - 2, current_date + 2, 'confirmed') returning id into b_live;
  insert into public.bookings (listing_id, guest_id, host_id, check_in, check_out, status) values ('l-ks', g, h, current_date, current_date + 3, 'pending') returning id into b_pend;
  insert into public.bookings (listing_id, guest_id, host_id, check_in, check_out, status) values ('l-ks', g, h, current_date + 5, current_date + 7, 'confirmed') returning id into b_next;
  insert into public.listings (id, owner_id, status, title) values ('l-ks2', h, 'draft', 'ТЕСТ Второй дом');
  insert into public.bookings (listing_id, guest_id, host_id, check_in, check_out, status) values ('l-ks2', g, h, current_date, current_date + 1, 'confirmed') returning id into b_today;
  insert into public.listings (id, owner_id, status, title) values ('l-ks3', h, 'draft', 'ТЕСТ Третий дом');
  insert into public.bookings (listing_id, guest_id, host_id, check_in, check_out, status, cancel_requested_at) values ('l-ks3', g, h, current_date - 1, current_date + 1, 'confirmed', now()) returning id into b_ask;

  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  delete from public.listings where id in ('l-ks', 'l-ks2', 'l-ks3');
  get diagnostics n = row_count;
  res := res || case when n = 3 then '1 удалено ✓; ' else '1 удалено ' || n || '=ПЛОХО; ' end;

  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  select status into t from public.bookings where id = b_live;
  res := res || case when t = 'confirmed' then '2 гость живёт — в силе ✓; ' else '2 ' || t || '=ПЛОХО; ' end;
  select status into t from public.bookings where id = b_today;
  res := res || case when t = 'confirmed' then '3 заезд сегодня — в силе ✓; ' else '3 ' || t || '=ПЛОХО; ' end;
  select status into t from public.bookings where id = b_next;
  res := res || case when t = 'cancelled' then '4 будущая отменена ✓; ' else '4 ' || t || '=ПЛОХО; ' end;
  select status into t from public.bookings where id = b_pend;
  res := res || case when t = 'cancelled' then '5 запрос отменён ✓; ' else '5 ' || t || '=ПЛОХО; ' end;
  select status into t from public.bookings where id = b_ask;
  res := res || case when t = 'cancelled' then '6 гость просил отмену — отменена ✓; ' else '6 ' || t || '=ПЛОХО; ' end;
  res := res || case when public.booking_contact(b_live) = '+996555000099' then '7 телефон хозяина виден ✓; ' else '7 телефон=ПЛОХО; ' end;
  begin
    insert into public.reviews (booking_id, direction, rating) values (b_live, 'guest', 1);
    res := res || '8 отзыв до выезда=ПЛОХО; ';
  exception when others then res := res || '8 до выезда рано ✓; ';
  end;
  execute 'reset role';
  select count(*) into n from public.notifications where user_id = g and title like '%ваша бронь в силе';
  res := res || case when n = 2 then '9 уведомления «в силе» ✓; ' else '9 уведомлений ' || n || '=ПЛОХО; ' end;
  select count(*) into n from public.notifications where user_id = g and kind = 'booking_cancelled';
  res := res || case when n = 3 then '10 уведомления об отмене ✓; ' else '10 отмен ' || n || '=ПЛОХО; ' end;

  -- прошло время: гость выехал
  update public.bookings set check_in = current_date - 4, check_out = current_date - 1 where id = b_live;
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.reviews (booking_id, direction, rating) values (b_live, 'guest', 1);
  execute 'reset role';
  select count(*) into n from public.reviews where booking_id = b_live and target_id = h;
  res := res || case when n = 1 then '11 после выезда отзыв принят ✓' else '11 отзыв=ПЛОХО' end;
  raise exception 'ИТОГ: %', res;
end $$;
