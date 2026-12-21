-- Переходы статуса брони (057). Ничего не сохраняет: в конце блок падает с итогом, база всё откатывает.
do $$
declare
  h uuid := '00000000-0000-4000-8000-0000000000fb';
  g uuid := '00000000-0000-4000-8000-0000000000fc';
  a uuid := '00000000-0000-4000-8000-0000000000fa';
  c text[]; ids uuid[] := '{}'; x uuid; i int := 0; r record; res text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', '{}', now(), now(), now()
  from (values (a, 'bs-a@solnce.test'), (h, 'bs-h@solnce.test'), (g, 'bs-g@solnce.test')) as u(id, email);
  update public.profiles set role = 'host' where id = h;
  update public.profiles set role = 'admin' where id = a;
  insert into public.listings (id, owner_id, status, title) values ('l-bs', h, 'draft', 'ТЕСТ Дом у озера'), ('l-bs2', a, 'draft', 'ТЕСТ Дом админа');
  -- статус, заезд, выезд (дней от сегодня), просил ли отмену, новый статус, можно ли
  foreach c slice 1 in array array[
    ['cancelled','5','7','','confirmed','нет'], ['confirmed','5','7','','completed','нет'], ['pending','5','7','','completed','нет'],
    ['pending','-3','-1','','confirmed','нет'], ['confirmed','-3','0','да','cancelled','нет'], ['completed','-3','-1','да','cancelled','нет'],
    ['confirmed','-1','2','','cancelled','нет'], ['confirmed','-1','2','да','cancelled','да'], ['confirmed','15','17','','cancelled','да'],
    ['pending','25','27','','confirmed','да'], ['pending','-3','-1','','cancelled','да']] loop
    i := i + 1;
    insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status, cancel_requested_at)
    values ('l-bs', g, h, 'ТЕСТ Гость', current_date + c[2]::int, current_date + c[3]::int, c[1], case when c[4] = 'да' then now() end) returning id into x;
    perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    begin
      update public.bookings set status = c[5] where id = x;
      res := res || i || case when c[6] = 'да' then ' ✓; ' else ' ' || c[1] || '→' || c[5] || ' прошло=ПЛОХО; ' end;
    exception when others then
      res := res || i || case when c[6] = 'нет' then ' ✓; ' else ' ' || sqlerrm || '=ПЛОХО; ' end;
    end;
    execute 'reset role';
  end loop;

  -- администратор отменяет бронь своего объекта как хозяин
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('l-bs2', g, a, 'ТЕСТ Гость', current_date + 5, current_date + 7, 'confirmed') returning id into x;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  update public.bookings set status = 'cancelled' where id = x;
  execute 'reset role';
  select * into r from public.bookings where id = x;
  res := res || case when r.cancelled_by = 'host' then '12 ✓; ' else '12 кто отменил=' || coalesce(r.cancelled_by, 'пусто') || '=ПЛОХО; ' end;

  -- хозяин с бронями удаляет аккаунт: будущая бронь гостя отменяется, история остаётся
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('l-bs', g, h, 'ТЕСТ Гость', current_date + 35, current_date + 37, 'confirmed') returning id into x;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    perform public.delete_my_account();
    res := res || '13 ✓; ';
  exception when others then res := res || '13 аккаунт не удалить: ' || sqlerrm || '=ПЛОХО; ';
  end;
  execute 'reset role';
  select * into r from public.bookings where id = x;
  res := res || case when r.status = 'cancelled' and r.host_id is null and r.listing_title = 'ТЕСТ Дом у озера' then '14 ✓; ' else '14 бронь ' || r.status || '=ПЛОХО; ' end;
  res := res || case when exists (select 1 from public.notifications where user_id = g and kind = 'booking_cancelled' and title like 'Хозяин снял жильё%' and body like '%' || to_char(current_date + 35, 'DD.MM') || '%') then '15 ✓' else '15 уведомления нет=ПЛОХО' end;
  raise exception 'ИТОГ: %', res;
end $$;
