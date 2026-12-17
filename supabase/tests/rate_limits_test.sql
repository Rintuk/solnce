-- Проверка ограничений частоты (миграция 044). Ничего не сохраняет (в конце — откат с итогом).
-- Ожидаемое значение — в скобках.
do $$
declare
  g  uuid := '00000000-0000-4000-8000-0000000000d1';  -- гость
  h  uuid := '00000000-0000-4000-8000-0000000000d2';  -- хозяин
  i  int;
  ok int;
  n  int;
  err text;
  res text := '';
begin
  delete from auth.users where id in (g, h);
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (g, 'rl-g@solnce.test', 'Гость Лимит'), (h, 'rl-h@solnce.test', 'Хозяин Лимит')) as u(id, email, name);
  update public.profiles set onboarded = true where id in (g, h);
  update public.profiles set role = 'host' where id = h;
  update public.profiles set phone = '+996000000771', phone_verified_at = now() where id = g;
  update public.profiles set phone = '+996000000772', phone_verified_at = now() where id = h;
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values ('rl-l1', h, 'published', 'Хозяин', 'Дом для проверки лимитов', 'Бостери', 5000, 4, 'house', 'beach',
          'Тестовое объявление для проверки ограничений частоты, больше сорока символов.',
          array[h::text || '/1.jpg', h::text || '/2.jpg', h::text || '/3.jpg']);

  -- ---------- гость: сообщения ----------
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  ok := 0; err := '';
  for i in 1..21 loop
    begin
      insert into public.messages (listing_id, guest_id, body) values ('rl-l1', g, 'Сообщение ' || i);
      ok := ok + 1;
    exception when others then err := sqlerrm;
    end;
  end loop;
  res := res || 'сообщений прошло из 21=' || ok || ' (20); ошибка: «' || err || '»; ';

  -- ---------- гость: запросы на бронь ----------
  ok := 0; err := '';
  for i in 1..11 loop
    begin
      insert into public.bookings (listing_id, check_in, check_out) values ('rl-l1', current_date + 10 * i, current_date + 10 * i + 2);
      ok := ok + 1;
    exception when others then err := sqlerrm;
    end;
  end loop;
  res := res || 'броней прошло из 11=' || ok || ' (10); ошибка: «' || err || '»; ';

  -- ---------- гость: просмотры одного объявления ----------
  for i in 1..3 loop
    insert into public.listing_views (listing_id) values ('rl-l1');
  end loop;
  execute 'reset role';
  select count(*) into n from public.listing_views where listing_id = 'rl-l1';
  res := res || 'просмотров вошедшего из 3=' || n || ' (1); ';

  -- ---------- без входа: просмотры и аналитика ----------
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  execute 'set local role anon';
  for i in 1..7 loop
    insert into public.listing_views (listing_id) values ('rl-l1');
  end loop;
  for i in 1..125 loop
    insert into public.events (vid, sid, kind, path) values ('rl-test-vid-1', 'rl-test-sid-1', 'page', '/');
  end loop;
  insert into public.events (vid, sid, kind, path) values ('rl-test-vid-2', 'rl-test-sid-2', 'page', '/');
  begin
    select count(*) into n from public.rate_hits;
    res := res || 'аноним читает счётчики=ПРОШЛО(плохо); ';
  exception when others then res := res || 'аноним читает счётчики=запрет ✓; ';
  end;
  begin
    perform public.rate_take('x', 1000, interval '1 minute');
    res := res || 'аноним вызывает rate_take=ПРОШЛО(плохо); ';
  exception when others then res := res || 'аноним вызывает rate_take=запрет ✓; ';
  end;
  execute 'reset role';
  select count(*) into n from public.listing_views where listing_id = 'rl-l1';
  res := res || 'просмотров всего (1 вошедший + 5 без входа)=' || n || ' (6); ';
  select count(*) into n from public.events where vid = 'rl-test-vid-1';
  res := res || 'событий одного браузера из 125=' || n || ' (120); ';
  select count(*) into n from public.events where vid = 'rl-test-vid-2';
  res := res || 'событие другого браузера=' || n || ' (1); ';

  -- ---------- служебно (SQL Editor) — без ограничений ----------
  for i in 1..3 loop
    insert into public.listing_views (listing_id) values ('rl-l1');
  end loop;
  select count(*) into n from public.listing_views where listing_id = 'rl-l1';
  res := res || 'служебные просмотры не ограничены=' || n || ' (9); ';

  raise exception 'ИТОГ: %', res;
end $$;
