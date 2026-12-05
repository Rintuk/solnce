-- Проверка: копий радаров нет. Ничего не сохраняет (в конце — откат с итогом).
do $$
declare
  g  uuid := '00000000-0000-4000-8000-0000000000e1';
  g2 uuid := '00000000-0000-4000-8000-0000000000e2';
  r1 uuid; r2 uuid;
  n int; res text := '';
begin
  delete from auth.users where id in (g, g2);
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', '{}'::jsonb, now(), now(), now()
  from (values (g, 'ru-g@solnce.test'), (g2, 'ru-g2@solnce.test')) as u(id, email);
  update public.profiles set onboarded = true where id in (g, g2);

  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.radars (title, filters) values ('r', '{"query":"Бостери","checkIn":"2027-07-01","checkOut":"2027-07-08","guests":2,"types":["house","flat"]}') returning id into r1;

  begin
    insert into public.radars (title, filters) values ('r', '{"query":"Бостери","checkIn":"2027-07-01","checkOut":"2027-07-08","guests":2,"types":["house","flat"]}');
    res := res || 'точная копия=ПРОШЛО(плохо); ';
  exception when others then res := res || 'точная копия=запрет ✓; ';
  end;
  begin
    insert into public.radars (title, filters) values ('r', '{"query":"  бостери ","checkIn":"2027-07-01","checkOut":"2027-07-08","guests":2,"types":["flat","house"]}');
    res := res || 'регистр/пробелы/порядок=ПРОШЛО(плохо); ';
  exception when others then res := res || 'регистр/пробелы/порядок=запрет ✓; ';
  end;
  begin
    insert into public.radars (title, filters) values ('r', '{"query":"Бостери","checkIn":"2027-07-01","checkOut":"2027-07-08","guests":2,"types":["house","flat"],"priceMax":5000}');
    res := res || 'другой бюджет=ПРОШЛО(плохо); ';
  exception when others then res := res || 'другой бюджет=запрет ✓; ';
  end;
  begin
    insert into public.radars (title, filters) values ('r', '{"query":"Ёлка","guests":2}');
    insert into public.radars (title, filters) values ('r', '{"query":"елка","guests":2}');
    res := res || 'ё/е=ПРОШЛО(плохо); ';
  exception when others then res := res || 'ё/е=запрет ✓; ';
  end;
  -- другие даты — это уже другой радар
  insert into public.radars (title, filters) values ('r', '{"query":"Бостери","checkIn":"2027-08-01","checkOut":"2027-08-08","guests":2,"types":["house","flat"]}') returning id into r2;
  res := res || 'другие даты=можно ✓; ';
  -- превратить второй радар в копию первого через изменение — нельзя
  begin
    update public.radars set filters = '{"query":"Бостери","checkIn":"2027-07-01","checkOut":"2027-07-08","guests":2,"types":["house","flat"]}' where id = r2;
    res := res || 'копия через изменение=ПРОШЛО(плохо); ';
  exception when others then res := res || 'копия через изменение=запрет ✓; ';
  end;
  -- бюджет у существующего менять можно
  update public.radars set filters = filters || '{"priceMax":4000}' where id = r1;
  get diagnostics n = row_count;
  res := res || 'смена бюджета=' || n || ' (1); ';

  -- у другого гостя такой же радар — можно
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  insert into public.radars (title, filters) values ('r', '{"query":"Бостери","checkIn":"2027-07-01","checkOut":"2027-07-08","guests":2,"types":["house","flat"]}');
  res := res || 'другой гость=можно ✓';
  raise exception 'ИТОГ: %', res;
end $$;
