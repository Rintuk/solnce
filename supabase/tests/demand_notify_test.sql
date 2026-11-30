-- Проверка уведомлений хозяевам о «Спросе рядом». Ничего не сохраняет (в конце — откат с итогом).
do $$
declare
  g  uuid := '00000000-0000-4000-8000-0000000000a1';
  h1 uuid := '00000000-0000-4000-8000-0000000000b1';
  h2 uuid := '00000000-0000-4000-8000-0000000000b2';
  imgs1 text[]; imgs2 text[];
  descr text := 'Тестовое объявление для проверки спроса рядом: дом у озера, рядом пляж.';
  rid uuid; n1 int; n2 int; res text := '';
begin
  delete from auth.users where id in (g, h1, h2);
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (g, 'dn-g@solnce.test', 'Гость'), (h1, 'dn-h1@solnce.test', 'Хозяин С'), (h2, 'dn-h2@solnce.test', 'Хозяин Без')) as u(id, email, name);
  update public.profiles set onboarded = true, role = 'host' where id in (h1, h2);
  update public.profiles set notify_demand = true where id = h1;
  imgs1 := array[h1::text || '/1.jpg', h1::text || '/2.jpg', h1::text || '/3.jpg'];
  imgs2 := array[h2::text || '/1.jpg', h2::text || '/2.jpg', h2::text || '/3.jpg'];
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values ('dn-l1', h1, 'published', 'Хозяин С', 'Дом у озера Тест', 'Бостери', 6000, 4, 'house', 'beach', descr, imgs1),
         ('dn-l2', h2, 'published', 'Хозяин Без', 'Коттедж у пляжа Тест', 'Бостери', 6000, 4, 'house', 'beach', descr, imgs2);

  insert into public.radars (user_id, title, filters) values (g, 'r', jsonb_build_object('query', 'Бостери', 'guests', 2, 'priceMax', 5000)) returning id into rid;
  update public.radars set title = 'r2' where id = rid;           -- условия не менялись — повторно не шлём
  update public.radars set filters = filters || '{"guests": 3}' where id = rid; -- поменялись — тот же объект не дублируем (одно на радар+объект)

  select count(*) into n1 from public.notifications where user_id = h1 and kind = 'demand';
  select count(*) into n2 from public.notifications where user_id = h2 and kind = 'demand';
  res := 'хозяин с уведомлениями получил=' || n1 || ' (ожид. 1); хозяин без уведомлений получил=' || n2 || ' (ожид. 0)';
  raise exception 'ИТОГ: %', res;
end $$;
