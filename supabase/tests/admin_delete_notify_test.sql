-- Администратор удаляет гостя и хозяина с бронями (059). Ничего не сохраняет: в конце блок падает с итогом, база всё откатывает.
do $$
declare
  h uuid := '00000000-0000-4000-8000-0000000000fb'; g uuid := '00000000-0000-4000-8000-0000000000fc';
  g2 uuid := '00000000-0000-4000-8000-0000000000fd'; a uuid := '00000000-0000-4000-8000-0000000000fa';
  s uuid; f uuid; r record; n int; res text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', '{}', now(), now(), now()
  from (values (a, 'an-a@solnce.test'), (h, 'an-h@solnce.test'), (g, 'an-g@solnce.test'), (g2, 'an-g2@solnce.test')) as u(id, email);
  update public.profiles set role = 'host' where id = h;
  update public.profiles set role = 'admin' where id = a;
  insert into public.listings (id, owner_id, status, title) values ('l-an', h, 'draft', 'ТЕСТ Дом у озера');
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status) values
    ('l-an', g, h, 'ТЕСТ Первый', current_date + 5, current_date + 7, 'confirmed'),
    ('l-an', g, h, 'ТЕСТ Первый', current_date + 9, current_date + 11, 'pending'),
    ('l-an', g, h, 'ТЕСТ Первый', current_date - 9, current_date - 7, 'completed');
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('l-an', g2, h, 'ТЕСТ Второй', current_date - 1, current_date + 2, 'confirmed') returning id into s;
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('l-an', g2, h, 'ТЕСТ Второй', current_date + 20, current_date + 22, 'confirmed') returning id into f;

  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    perform public.admin_delete_user(g); res := res || '1 хозяин удалил=ПЛОХО; ';
  exception when others then res := res || '1 не админу нельзя ✓; ';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform public.admin_delete_user(g);
  execute 'reset role';
  select count(*) into n from public.notifications where user_id = h and title = 'Поддержка отменила бронь' and body like 'ТЕСТ Первый%Аккаунт гостя удалён';
  res := res || case when n = 2 then '2 хозяин знает о броне и запросе ✓; ' else '2 уведомлений ' || n || '=ПЛОХО; ' end;
  res := res || case when not exists (select 1 from auth.users where id = g) then '3 гость удалён ✓; ' else '3=ПЛОХО; ' end;

  execute 'set local role authenticated';
  perform public.admin_delete_user(h);
  execute 'reset role';
  select * into r from public.bookings where id = f;
  res := res || case when r.status = 'cancelled' and r.cancelled_by = 'support' and r.cancel_reason = 'Аккаунт хозяина удалён' and r.host_id is null then '4 будущая отменена ✓; ' else '4 ' || r.status || '=ПЛОХО; ' end;
  select count(*) into n from public.notifications where user_id = g2 and title = 'Поддержка отменила бронь' and body like '%Аккаунт хозяина удалён';
  res := res || case when n = 1 then '5 гость знает ✓; ' else '5 уведомлений ' || n || '=ПЛОХО; ' end;
  select * into r from public.bookings where id = s;
  res := res || case when r.status = 'confirmed' and r.listing_title = 'ТЕСТ Дом у озера' then '6 живущий остаётся ✓; ' else '6 ' || r.status || '=ПЛОХО; ' end;
  select count(*) into n from public.notifications where user_id = g2 and title like '%не отменена';
  res := res || case when n = 1 then '7 живущий предупреждён ✓; ' else '7 уведомлений ' || n || '=ПЛОХО; ' end;
  select count(*) into n from public.notifications where user_id = g2;
  res := res || case when n = 2 then '8 без лишних ✓' else '8 всего ' || n || '=ПЛОХО' end;
  raise exception 'ИТОГ: %', res;
end $$;
