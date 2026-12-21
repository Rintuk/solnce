-- Отзыв после удаления объявления (053). Ничего не сохраняет: в конце блок падает с итогом, база всё откатывает.
do $$
declare
  h  uuid := '00000000-0000-4000-8000-0000000000f4';
  g  uuid := '00000000-0000-4000-8000-0000000000f5';
  b1 uuid; n int; x numeric; r record; res text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (h, 'rd-h@solnce.test', 'ТЕСТ Хозяин'), (g, 'rd-g@solnce.test', 'ТЕСТ Гость')) as u(id, email, name);
  update public.profiles set onboarded = true where id in (h, g);
  update public.profiles set role = 'host' where id = h;
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  select v.id, h, 'published', 'ТЕСТ Хозяин', v.title, 'Бостери', 4000, 4, 'house', 'beach',
         'Тестовое объявление для проверки отзывов после удаления, больше сорока символов.', array[h::text || '/1.jpg', h::text || '/2.jpg', h::text || '/3.jpg']
  from (values ('l-rd-1', 'ТЕСТ Удаляемый дом'), ('l-rd-2', 'ТЕСТ Второй дом')) as v(id, title);
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('l-rd-1', g, h, 'ТЕСТ Гость', current_date - 5, current_date - 2, 'confirmed') returning id into b1;

  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  delete from public.listings where id = 'l-rd-1';

  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  select status into r from public.bookings where id = b1;
  res := res || case when r.status = 'confirmed' then '1 прошедшая не отменена ✓; ' else '1 статус=ПЛОХО; ' end;
  select * into r from public.my_review_tasks() where booking_id = b1;
  res := res || case when r.listing_title = 'ТЕСТ Удаляемый дом' and r.other_name = 'ТЕСТ Хозяин' and r.my_rating is null then '2 название и хозяин ✓; ' else '2 задача=ПЛОХО; ' end;
  insert into public.reviews (booking_id, direction, rating, scores, text) values (b1, 'guest', 2, '{"clean":2}', 'Не как в описании');
  select count(*) into n from public.my_review_tasks() where booking_id = b1 and my_rating = 2;
  res := res || case when n = 1 then '3 отзыв принят ✓; ' else '3 отзыв=ПЛОХО; ' end;
  select host_rating into x from public.listings_public where id = 'l-rd-2';
  res := res || case when x = 2 then '4 рейтинг хозяина учёл ✓; ' else '4 рейтинг=' || coalesce(x::text, 'нет') || ' ПЛОХО; ' end;
  begin
    insert into public.reviews (booking_id, direction, rating) values (b1, 'guest', 5);
    res := res || '5 второй отзыв=ПЛОХО; ';
  exception when others then res := res || '5 второй отзыв=запрет ✓; ';
  end;
  execute 'reset role';
  select count(*) into n from public.notifications where user_id = h and kind = 'review' and body like '%ТЕСТ Удаляемый дом%';
  res := res || case when n = 1 then '6 хозяину уведомление с названием ✓' else '6 уведомление=ПЛОХО' end;
  raise exception 'ИТОГ: %', res;
end $$;
