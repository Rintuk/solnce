-- Отмена хозяином со дня заезда (055). Ничего не сохраняет: в конце блок падает с итогом, база всё откатывает.
do $$
declare
  h uuid := '00000000-0000-4000-8000-0000000000f8';
  g uuid := '00000000-0000-4000-8000-0000000000f9';
  ids uuid[] := '{}'; b uuid; i int; n int; t text; res text := '';
  ins date[] := array[current_date - 2, current_date, current_date - 5, current_date + 5, current_date, current_date - 1];
  outs date[] := array[current_date + 2, current_date + 1, current_date - 1, current_date + 7, current_date + 2, current_date + 1];
  st text[] := array['confirmed', 'confirmed', 'completed', 'confirmed', 'pending', 'confirmed'];
  names text[] := array['живёт', 'заезд сегодня', 'завершена', 'будущая', 'запрос', 'гость просил'];
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (h, 'hc-h@solnce.test', 'ТЕСТ Хозяин'), (g, 'hc-g@solnce.test', 'ТЕСТ Гость')) as u(id, email, name);
  update public.profiles set onboarded = true where id in (h, g);
  update public.profiles set role = 'host' where id = h;
  -- у каждой брони своё объявление, чтобы даты не пересекались
  for i in 1..6 loop
    insert into public.listings (id, owner_id, status, title) values ('l-hc' || i, h, 'draft', 'ТЕСТ Дом ' || i);
    insert into public.bookings (listing_id, guest_id, host_id, check_in, check_out, status) values ('l-hc' || i, g, h, ins[i], outs[i], st[i]) returning id into b;
    ids := ids || b;
  end loop;

  -- гость просит отменить последнюю
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  update public.bookings set cancel_requested_at = now(), cancel_reason = 'Планы изменились' where id = ids[6];

  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  for i in 1..6 loop
    begin
      update public.bookings set status = 'cancelled' where id = ids[i];
      get diagnostics n = row_count;
      t := case when n = 1 then 'отменена' else 'не тронута' end;
    exception when others then t := case when sqlerrm like 'Поездка уже началась%' then 'запрет' else sqlerrm end;
    end;
    res := res || i || ' ' || names[i] || ' — ' || t || case when t = case when i <= 3 then 'запрет' else 'отменена' end then ' ✓; ' else '=ПЛОХО; ' end;
  end loop;
  -- начавшаяся поездка завершается как обычно
  update public.bookings set status = 'completed' where id = ids[1];
  get diagnostics n = row_count;
  res := res || case when n = 1 then '7 завершить можно ✓; ' else '7 завершить=ПЛОХО; ' end;
  -- удаление объявления со всеми видами броней по-прежнему работает
  delete from public.listings where owner_id = h;
  get diagnostics n = row_count;
  res := res || case when n = 6 then '8 объявления удаляются ✓' else '8 удалено ' || n || '=ПЛОХО' end;
  execute 'reset role';
  raise exception 'ИТОГ: %', res;
end $$;
