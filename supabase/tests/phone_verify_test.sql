-- Проверка подтверждения номера (миграция 039). Ничего не сохраняет (в конце — откат с итогом).
-- Ожидаемое значение — в скобках; «запрет ✓» — база отказала, как и должна.
do $$
declare
  g   uuid := '00000000-0000-4000-8000-0000000000e1';  -- гость
  g2  uuid := '00000000-0000-4000-8000-0000000000e2';  -- второй гость (для проверки «один номер — один аккаунт»)
  h   uuid := '00000000-0000-4000-8000-0000000000f1';  -- хозяин без номера
  h2  uuid := '00000000-0000-4000-8000-0000000000f2';  -- хозяин, у которого объявление уже было опубликовано
  imgs text[];
  t1 text; t2 text;
  n int; res text := '';
begin
  delete from auth.users where id in (g, g2, h, h2);
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (g, 'pv-g@solnce.test', 'Айгуль'), (g2, 'pv-g2@solnce.test', 'Бакыт'), (h, 'pv-h@solnce.test', 'Нурлан'), (h2, 'pv-h2@solnce.test', 'Эркин')) as u(id, email, name);
  update public.profiles set onboarded = true where id in (g, g2, h, h2);
  update public.profiles set role = 'host' where id in (h, h2);
  imgs := array[h::text || '/1.jpg', h::text || '/2.jpg', h::text || '/3.jpg'];

  -- служебно: опубликованное объявление хозяина h2 (без номера — как старые объявления) и черновик хозяина h
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values ('pv-l1', h2, 'published', 'Эркин', 'Дом у озера Номер', 'Бостери', 6000, 4, 'house', 'beach', 'Тестовое объявление для проверки номера, больше сорока символов текста.', array[h2::text || '/1.jpg', h2::text || '/2.jpg', h2::text || '/3.jpg']);
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values ('pv-l2', h, 'draft', 'Нурлан', 'Дом в горах Номер', 'Каракол', 5000, 4, 'house', 'beach', 'Тестовое объявление для проверки номера, больше сорока символов текста.', imgs);

  -- ---------- гость без номера ----------
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    insert into public.messages (listing_id, guest_id, body) values ('pv-l1', g, 'Здравствуйте!');
    res := res || 'сообщение без номера=ПРОШЛО(плохо); ';
  exception when others then res := res || 'сообщение без номера=запрет ✓; ';
  end;
  begin
    insert into public.bookings (listing_id, check_in, check_out) values ('pv-l1', current_date + 10, current_date + 12);
    res := res || 'бронь без номера=ПРОШЛО(плохо); ';
  exception when others then res := res || 'бронь без номера=запрет ✓; ';
  end;
  begin
    update public.profiles set phone = '+996555111222' where id = g;
    res := res || 'вписать номер вручную=ПРОШЛО(плохо); ';
  exception when others then res := res || 'вписать номер вручную=запрет ✓; ';
  end;
  begin
    update public.profiles set phone_verified_at = now() where id = g;
    res := res || 'отметить себя подтверждённым=ПРОШЛО(плохо); ';
  exception when others then res := res || 'отметить себя подтверждённым=запрет ✓; ';
  end;
  t1 := public.phone_verify_start();
  t2 := public.phone_verify_start();
  res := res || 'ключ 24 знака=' || (t2 ~ '^[a-f0-9]{24}$') || ' (true); ';
  select count(*) into n from public.phone_verifications;
  res := res || 'гость видит таблицу ключей=' || n || ' (0); ';

  -- ---------- хозяин без номера ----------
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  begin
    update public.listings set status = 'published' where id = 'pv-l2';
    get diagnostics n = row_count;
    res := res || 'публикация без номера=ПРОШЛО(плохо, строк ' || n || '); ';
  exception when others then res := res || 'публикация без номера=запрет ✓; ';
  end;
  -- старое опубликованное объявление хозяина без номера можно править, оно не снимается
  perform set_config('request.jwt.claims', json_build_object('sub', h2, 'role', 'authenticated')::text, true);
  begin
    update public.listings set price_per_night = 6500 where id = 'pv-l1';
    get diagnostics n = row_count;
    res := res || 'правка старого опубликованного=' || n || ' (1); ';
  exception when others then res := res || 'правка старого опубликованного=ОТКАЗ(плохо: ' || sqlerrm || '); ';
  end;

  -- ---------- сервер: ключи и подтверждение (как делает бот) ----------
  execute 'reset role';
  select count(*) into n from public.phone_verifications where user_id = g;
  res := res || 'ключей у гостя после двух запросов=' || n || ' (1); ';
  select count(*) into n from public.phone_verifications where token = t1;
  res := res || 'старый ключ удалён=' || (n = 0) || ' (true); ';
  update public.profiles set phone = '+996555111222', phone_verified_at = now() where id = g;
  update public.profiles set phone = '+996700333444', phone_verified_at = now() where id = h;
  begin
    update public.profiles set phone = '+996555111222', phone_verified_at = now() where id = g2;
    res := res || 'тот же номер второму аккаунту=ПРОШЛО(плохо); ';
  exception when unique_violation then res := res || 'тот же номер второму=запрет ✓; ';
  end;

  -- ---------- с подтверждённым номером ----------
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    insert into public.messages (listing_id, guest_id, body) values ('pv-l1', g, 'Здравствуйте!');
    res := res || 'сообщение с номером=можно ✓; ';
  exception when others then res := res || 'сообщение с номером=ОТКАЗ(плохо: ' || sqlerrm || '); ';
  end;
  begin
    insert into public.bookings (listing_id, check_in, check_out) values ('pv-l1', current_date + 10, current_date + 12);
    res := res || 'бронь с номером=можно ✓; ';
  exception when others then res := res || 'бронь с номером=ОТКАЗ(плохо: ' || sqlerrm || '); ';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  begin
    update public.listings set status = 'published' where id = 'pv-l2';
    get diagnostics n = row_count;
    res := res || 'публикация с номером=' || n || ' (1); ';
  exception when others then res := res || 'публикация с номером=ОТКАЗ(плохо: ' || sqlerrm || '); ';
  end;
  -- хозяин без номера не может ответить гостю
  perform set_config('request.jwt.claims', json_build_object('sub', h2, 'role', 'authenticated')::text, true);
  begin
    insert into public.messages (listing_id, guest_id, body) values ('pv-l1', g, 'Добрый день');
    res := res || 'ответ хозяина без номера=ПРОШЛО(плохо)';
  exception when others then res := res || 'ответ хозяина без номера=запрет ✓';
  end;

  execute 'reset role';
  raise exception 'ИТОГ: %', res;
end $$;
