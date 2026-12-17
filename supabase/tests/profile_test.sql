-- Проверка профиля: о себе, номер (только через бота, миграция 039), удаление аккаунта. Ничего не сохраняет (в конце — откат с итогом).
do $$
declare
  g  uuid := '00000000-0000-4000-8000-0000000000a1';
  h  uuid := '00000000-0000-4000-8000-0000000000b1';
  imgs text[];
  n int; res text := '';
begin
  delete from auth.users where id in (g, h);
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (g, 'pf-g@solnce.test', 'Гость'), (h, 'pf-h@solnce.test', 'Хозяин')) as u(id, email, name);
  update public.profiles set onboarded = true where id in (g, h);
  update public.profiles set role = 'host' where id = h;
  imgs := array[h::text || '/1.jpg', h::text || '/2.jpg', h::text || '/3.jpg'];
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values ('pf-l1', h, 'published', 'Хозяин', 'Дом у озера Тест', 'Бостери', 6000, 4, 'house', 'beach', 'Тестовое объявление для проверки удаления аккаунта, больше сорока символов.', imgs);
  insert into public.radars (user_id, title, filters) values (g, 'r', '{"query": "Бостери"}');
  -- номер подтверждает бот (сервер), не сам человек
  update public.profiles set phone = '+996555123456', phone_verified_at = now() where id = g;

  -- гость меняет свои поля
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  update public.profiles set about = 'Люблю море' where id = g;
  get diagnostics n = row_count;
  res := res || 'о себе=' || n || ' (ожид. 1); ';
  begin
    update public.profiles set phone = '+996700000000' where id = g;
    res := res || 'сам меняет номер=ПРОШЛО(плохо); ';
  exception when others then res := res || 'сам меняет номер=запрет ✓; ';
  end;
  begin
    update public.profiles set avatar_url = 'javascript:alert(1)' where id = g;
    res := res || 'плохой аватар=ПРОШЛО(плохо); ';
  exception when others then res := res || 'плохой аватар=запрет ✓; ';
  end;
  -- чужой профиль менять нельзя (RLS — 0 строк)
  update public.profiles set about = 'взлом' where id = h;
  get diagnostics n = row_count;
  res := res || 'чужой профиль строк=' || n || ' (ожид. 0); ';

  -- хозяин удаляет аккаунт
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  perform public.delete_my_account();
  execute 'reset role';
  select count(*) into n from auth.users where id = h;
  res := res || 'хозяин удалён=' || (n = 0) || '; ';
  select count(*) into n from public.listings where id = 'pf-l1';
  res := res || 'объявления хозяина остались=' || n || ' (ожид. 0); ';
  select count(*) into n from public.profiles where id = g and phone is not null;
  res := res || 'гость с телефоном=' || n || ' (ожид. 1)';
  raise exception 'ИТОГ: %', res;
end $$;
