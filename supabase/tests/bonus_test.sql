-- Проверка бонусов (этап 1, тестовый режим): кто участвует, начисления, потолки, списания, сгорание, права.
-- Ничего не сохраняет (в конце — откат с итогом).
do $$
declare
  t  uuid := '00000000-0000-4000-8000-0000000000e1';  -- тестер-хозяин
  u  uuid := '00000000-0000-4000-8000-0000000000e2';  -- обычный пользователь (не тестер)
  g  uuid := '00000000-0000-4000-8000-0000000000e3';  -- тестер-гость
  a  uuid := '00000000-0000-4000-8000-0000000000e4';  -- администратор
  imgs text[];
  b1 uuid; b2 uuid;
  n int; j jsonb; res text := '';
begin
  delete from auth.users where id in (t, u, g, a);
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', x.id, 'authenticated', 'authenticated', x.email, '{"provider":"email"}', jsonb_build_object('full_name', x.name), now(), now(), now()
  from (values (t, 'bn-t@solnce.test', 'Нурлан Тест'), (u, 'bn-u@solnce.test', 'Обычный'), (g, 'bn-g@solnce.test', 'Айгуль'), (a, 'bn-a@solnce.test', 'Админ')) as x(id, email, name);
  update public.profiles set onboarded = true where id in (t, u, g, a);
  update public.profiles set role = 'host' where id in (t, u);
  update public.profiles set role = 'admin' where id = a;

  -- не тестер: полный профиль и объявление — ничего
  update public.profiles set avatar_url = 'https://x.test/a.jpg', phone = '+996 555 000 111', about = 'Сдаю дом у озера давно' where id = u;
  imgs := array(select u::text || '/' || i || '.jpg' from generate_series(1, 10) i);
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values ('bn-lu', u, 'published', 'Обычный', 'Дом не тестера', 'Бостери', 5000, 4, 'house', 'beach', 'Тестовое объявление для проверки бонусов, больше сорока символов.', imgs);
  select count(*) into n from public.bonus_ledger where user_id = u;
  res := res || 'не тестер=' || n || ' (0); ';

  -- тестер: отметили — сразу проверка уже заполненного
  update public.profiles set bonus_tester = true where id in (t, g);
  update public.profiles set avatar_url = 'https://x.test/t.jpg', phone = '+996 555 000 222', about = 'Сдаю два дома в Бостери' where id = t;
  select coalesce(sum(amount), 0) into n from public.bonus_ledger where user_id = t and kind = 'profile';
  res := res || 'профиль=' || n || ' (30); ';
  update public.profiles set about = 'Сдаю два дома в Бостери, рядом пляж' where id = t;
  select count(*) into n from public.bonus_ledger where user_id = t and kind = 'profile';
  res := res || 'профиль повторно=' || n || ' (1); ';

  imgs := array(select t::text || '/' || i || '.jpg' from generate_series(1, 10) i);
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values ('bn-l1', t, 'published', 'Нурлан', 'Дом тестера', 'Бостери', 6000, 4, 'house', 'beach', 'Тестовое объявление для проверки бонусов, больше сорока символов.', imgs);
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values ('bn-l2', t, 'published', 'Нурлан', 'Второй дом', 'Бостери', 6000, 4, 'house', 'beach', 'Тестовое объявление для проверки бонусов, больше сорока символов.', imgs);
  select coalesce(sum(amount), 0) into n from public.bonus_ledger where user_id = t and kind in ('listing', 'photos');
  res := res || 'объявление+фото=' || n || ' (70, второй объект не считается); ';

  -- поездки: по 10 обоим, с тем же человеком — не чаще раза в 30 дней
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('bn-l1', g, t, 'Айгуль', current_date - 9, current_date - 7, 'confirmed') returning id into b1;
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('bn-l2', g, t, 'Айгуль', current_date - 5, current_date - 3, 'confirmed') returning id into b2;
  update public.bookings set status = 'completed' where id = b1;
  update public.bookings set status = 'completed' where id = b2;
  select count(*) into n from public.bonus_ledger where kind = 'trip' and user_id in (t, g);
  res := res || 'поездки=' || n || ' (2: по одной на каждого); ';

  -- потолок: отзывов до 3 в месяц, регулярных до 100
  perform public.bonus_award(g, 'review', 'r1', 10, 'отзыв');
  perform public.bonus_award(g, 'review', 'r2', 10, 'отзыв');
  perform public.bonus_award(g, 'review', 'r3', 10, 'отзыв');
  perform public.bonus_award(g, 'review', 'r4', 10, 'отзыв');
  select count(*) into n from public.bonus_ledger where user_id = g and kind = 'review';
  res := res || 'отзывов=' || n || ' (3); ';
  perform public.bonus_award(g, 'friend', 'f1', 50, 'друг');
  perform public.bonus_award(g, 'friend', 'f2', 50, 'друг');
  select coalesce(sum(amount), 0) into n from public.bonus_ledger where user_id = g and kind in ('review', 'trip', 'friend');
  res := res || 'регулярные за месяц=' || n || ' (100); ';

  -- списание из старых пачек и сгорание
  update public.bonus_ledger set expires_at = now() - interval '1 minute' where user_id = t and kind = 'profile';
  n := public.bonus_expire();
  select coalesce(sum(remaining), 0) into n from public.bonus_ledger where user_id = t and remaining > 0 and expires_at > now();
  res := res || 'после сгорания=' || n || ' (80); ';
  select count(*) into n from public.bonus_ledger where user_id = t and kind = 'expire' and amount = -30;
  res := res || 'запись о сгорании=' || n || ' (1); ';
  n := public.bonus_take(t, 60, 'spend', 'test-1', 'тест траты');
  res := res || 'списано=' || n || ' (60); ';
  n := public.bonus_take(t, 500, 'spend', 'test-2', 'больше баланса');
  res := res || 'списано сверх=' || n || ' (20); ';

  -- снятое объявление: забираем, сколько есть
  perform public.bonus_award(t, 'gift', null, 100, 'подарок');
  update public.listings set status = 'blocked' where id = 'bn-l1';
  select coalesce(sum(remaining), 0) into n from public.bonus_ledger where user_id = t and remaining > 0 and expires_at > now();
  res := res || 'после снятия объявления=' || n || ' (30 = 100 − 70); ';

  -- права: пользователь
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  j := public.my_bonus();
  res := res || 'my_bonus гостя: on=' || (j->>'on') || ' test=' || (j->>'test') || ' balance=' || (j->>'balance') || ' (true true 100); ';
  select count(*) into n from public.bonus_ledger;
  res := res || 'видит строк журнала=' || n || ' (только свои 6); ';
  begin
    insert into public.bonus_ledger (user_id, amount, kind, remaining) values (g, 1000, 'gift', 1000);
    res := res || 'сам себе баллы=ПРОШЛО(плохо); ';
  exception when others then res := res || 'сам себе баллы=запрет ✓; ';
  end;
  begin
    update public.profiles set bonus_tester = false where id = g;
    res := res || 'сам снял тестера=ПРОШЛО(плохо); ';
  exception when others then res := res || 'сам меняет тестера=запрет ✓; ';
  end;
  begin
    perform public.admin_bonus_adjust(g, 500, 'хочу');
    res := res || 'не админ начислил=ПРОШЛО(плохо); ';
  exception when others then res := res || 'не админ начислил=запрет ✓; ';
  end;
  begin
    perform public.bonus_award(g, 'gift', null, 500, 'хочу');
    res := res || 'вызвал bonus_award=ПРОШЛО(плохо); ';
  exception when others then res := res || 'bonus_award снаружи=запрет ✓; ';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  j := public.my_bonus();
  res := res || 'my_bonus не тестера: on=' || (j->>'on') || ' (false); ';

  -- администратор
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  n := public.admin_bonus_adjust(g, 50, 'Подарок к открытию сезона', true);
  res := res || 'админ начислил=' || n || ' (50); ';
  n := public.admin_bonus_adjust(g, -30, 'Исправление ошибки', false);
  res := res || 'админ списал=' || n || ' (-30); ';
  begin
    perform public.admin_bonus_adjust(u, 50, 'Не тестер');
    res := res || 'админ не тестеру=ПРОШЛО(плохо); ';
  exception when others then res := res || 'админ не тестеру=запрет ✓; ';
  end;
  update public.profiles set bonus_tester = true where id = u;
  select bonus_tester into n from (select bonus_tester::int from public.profiles where id = u) s;
  res := res || 'админ отметил тестера=' || n || ' (1); ';
  select count(*) into n from public.admin_bonus_balances() where user_id in (t, g);
  res := res || 'балансы в админке=' || n || ' (2); ';
  execute 'reset role';

  raise exception 'ИТОГ: %', res;
end $$;
