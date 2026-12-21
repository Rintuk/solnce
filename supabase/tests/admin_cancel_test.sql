-- Отмена брони администратором (056). Ничего не сохраняет: в конце блок падает с итогом, база всё откатывает.
do $$
declare
  a uuid := '00000000-0000-4000-8000-0000000000fa';
  h uuid := '00000000-0000-4000-8000-0000000000fb';
  g uuid := '00000000-0000-4000-8000-0000000000fc';
  b1 uuid; tk uuid; n int; r record; res text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (a, 'ac-a@solnce.test', 'ТЕСТ Админ'), (h, 'ac-h@solnce.test', 'ТЕСТ Хозяин'), (g, 'ac-g@solnce.test', 'ТЕСТ Гость')) as u(id, email, name);
  update public.profiles set onboarded = true where id in (a, h, g);
  update public.profiles set role = 'host' where id = h;
  update public.profiles set role = 'admin' where id = a;
  insert into public.listings (id, owner_id, status, title) values ('l-ac', h, 'draft', 'ТЕСТ Дом без гостя');
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('l-ac', g, h, 'ТЕСТ Гость', current_date - 1, current_date + 2, 'confirmed') returning id into b1;

  -- хозяин пишет в поддержку про эту бронь; сам отменить не может ни кнопкой, ни функцией
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  tk := (public.support_create('booking', 'Гость не приехал', 'Ждали весь день, телефон молчит', '{}', 'l-ac', b1::text, '{}') ->> 'id')::uuid;
  begin
    perform public.admin_cancel_booking(b1, 'Гость не приехал', tk);
    res := res || '1 хозяин отменил=ПЛОХО; ';
  exception when others then res := res || '1 хозяину нельзя ✓; ';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  begin
    perform public.admin_cancel_booking(b1, 'Хочу отменить', null);
    res := res || '2 гость отменил=ПЛОХО; ';
  exception when others then res := res || '2 гостю нельзя ✓; ';
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  begin
    perform public.admin_cancel_booking(b1, '  ', tk);
    res := res || '3 без причины=ПЛОХО; ';
  exception when others then res := res || '3 без причины нельзя ✓; ';
  end;
  perform public.admin_cancel_booking(b1, 'Гость не приехал и не отвечает', tk);
  begin
    perform public.admin_cancel_booking(b1, 'Ещё раз', tk);
    res := res || '4 повторно=ПЛОХО; ';
  exception when others then res := res || '4 повторно нельзя ✓; ';
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  select * into r from public.bookings where id = b1;
  res := res || case when r.status = 'cancelled' and r.cancelled_by = 'support' and r.cancel_reason = 'Гость не приехал и не отвечает' then '5 отменена, причина видна ✓; ' else '5 бронь=ПЛОХО; ' end;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  select count(*) into n from public.support_messages where ticket_id = tk;
  res := res || case when n = 1 then '6 заметку хозяин не видит ✓; ' else '6 сообщений у хозяина ' || n || '=ПЛОХО; ' end;
  execute 'reset role';
  select count(*) into n from public.support_messages where ticket_id = tk and internal and author_id = a and body like '%Гость не приехал и не отвечает%';
  res := res || case when n = 1 then '7 заметка в обращении ✓; ' else '7 заметка=ПЛОХО; ' end;
  select count(*) into n from public.notifications where user_id in (g, h) and title = 'Поддержка отменила бронь' and body like '%не отвечает%';
  res := res || case when n = 2 then '8 уведомления обоим ✓; ' else '8 уведомлений ' || n || '=ПЛОХО; ' end;
  select count(*) into n from public.notifications where user_id = g and kind = 'booking_cancelled';
  res := res || case when n = 1 then '9 без дублей ✓' else '9 дубли ' || n || '=ПЛОХО' end;
  raise exception 'ИТОГ: %', res;
end $$;
