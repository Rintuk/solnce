-- Удаление аккаунта при действующей брони и списание баллов (058). Ничего не сохраняет: в конце блок падает с итогом, база всё откатывает.
do $$
declare
  h uuid := '00000000-0000-4000-8000-0000000000fb'; g uuid := '00000000-0000-4000-8000-0000000000fc'; a uuid := '00000000-0000-4000-8000-0000000000fa';
  b uuid; k uuid; n int; res text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', '{}', now(), now(), now()
  from (values (a, 'da-a@solnce.test'), (h, 'da-h@solnce.test'), (g, 'da-g@solnce.test')) as u(id, email);
  update public.profiles set role = 'host', bonus_tester = true where id = h;
  update public.profiles set bonus_tester = true where id = g;
  update public.profiles set role = 'admin' where id = a;
  insert into public.listings (id, owner_id, status, title) values ('l-da', h, 'draft', 'ТЕСТ Дом у озера');

  -- баллы: поездка завершена → начислены обоим; гость 4 потратил; поддержка отменила → списано, не ниже нуля
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('l-da', g, h, 'ТЕСТ Гость', current_date - 5, current_date - 2, 'confirmed') returning id into k;
  update public.bookings set status = 'completed' where id = k;
  select count(*) into n from public.bonus_ledger where kind = 'trip' and ref = k::text and amount = 10;
  res := res || case when n = 2 then '1 начислены ✓; ' else '1 начислений ' || n || '=ПЛОХО; ' end;
  perform public.bonus_take(g, (select sum(remaining)::int - 6 from public.bonus_ledger where user_id = g), 'spend', 'тест', 'ТЕСТ');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.admin_cancel_booking(k, 'Гость не приехал', null);
  execute 'reset role';
  select amount into n from public.bonus_ledger where user_id = h and kind = 'revoke' and ref = 'trip:' || k;
  res := res || case when n = -10 then '2 у хозяина списано 10 ✓; ' else '2 хозяин ' || coalesce(n::text, 'нет') || '=ПЛОХО; ' end;
  select amount into n from public.bonus_ledger where user_id = g and kind = 'revoke' and ref = 'trip:' || k;
  res := res || case when n = -6 then '3 у гостя списан остаток 6 ✓; ' else '3 гость ' || coalesce(n::text, 'нет') || '=ПЛОХО; ' end;

  -- действующая бронь: не удалить ни гостя, ни хозяина
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('l-da', g, h, 'ТЕСТ Гость', current_date - 1, current_date + 1, 'confirmed') returning id into b;
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('l-da', g, h, 'ТЕСТ Гость', current_date + 20, current_date + 22, 'pending');
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    perform public.delete_my_account(); res := res || '4 гость удалился=ПЛОХО; ';
  exception when others then res := res || case when sqlerrm like '%действующая бронь: ТЕСТ Дом у озера%' then '4 гостю нельзя ✓; ' else '4 ' || sqlerrm || '=ПЛОХО; ' end;
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  begin
    perform public.delete_my_account(); res := res || '5 хозяин удалился=ПЛОХО; ';
  exception when others then res := res || case when sqlerrm like '%действующая бронь%' then '5 хозяину нельзя ✓; ' else '5 ' || sqlerrm || '=ПЛОХО; ' end;
  end;
  execute 'reset role';

  -- настал день выезда: можно; запрос гостя отзывается, хозяин об этом узнаёт
  update public.bookings set check_in = current_date - 2, check_out = current_date where id = b;
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  res := res || case when public.my_delete_block() is null then '6 после выезда можно ✓; ' else '6 запрет остался=ПЛОХО; ' end;
  begin
    perform public.delete_my_account();
  exception when others then res := res || sqlerrm || '=ПЛОХО; ';
  end;
  execute 'reset role';
  res := res || case when not exists (select 1 from auth.users where id = g) then '7 гость удалён ✓; ' else '7 не удалён=ПЛОХО; ' end;
  select count(*) into n from public.notifications where user_id = h and title = 'Гость отозвал запрос';
  res := res || case when n = 1 then '8 хозяин знает ✓' else '8 уведомлений ' || n || '=ПЛОХО' end;
  raise exception 'ИТОГ: %', res;
end $$;
