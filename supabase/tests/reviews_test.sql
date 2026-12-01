-- Проверка отзывов: права, «вслепую», рейтинг в витрине, ответы, напоминания. Ничего не сохраняет (в конце — откат с итогом).
do $$
declare
  g  uuid := '00000000-0000-4000-8000-0000000000c1';
  g2 uuid := '00000000-0000-4000-8000-0000000000c2';
  h  uuid := '00000000-0000-4000-8000-0000000000d1';
  b1 uuid; b2 uuid;
  gr uuid; hr uuid;
  imgs text[];
  n int; x numeric; res text := '';
begin
  delete from auth.users where id in (g, g2, h);
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (g, 'rv-g@solnce.test', 'Айгуль Тест'), (g2, 'rv-g2@solnce.test', 'Бакыт'), (h, 'rv-h@solnce.test', 'Нурлан')) as u(id, email, name);
  update public.profiles set onboarded = true where id in (g, g2, h);
  update public.profiles set role = 'host' where id = h;
  imgs := array[h::text || '/1.jpg', h::text || '/2.jpg', h::text || '/3.jpg'];
  insert into public.listings (id, owner_id, status, host_name, title, settlement, price_per_night, guests_max, type, scene, description, images)
  values ('rv-l1', h, 'published', 'Нурлан', 'Дом у озера Отзывы', 'Бостери', 6000, 4, 'house', 'beach', 'Тестовое объявление для проверки отзывов, больше сорока символов текста.', imgs);
  -- прошедшая поездка и будущая (служебная вставка — без проверки дат)
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('rv-l1', g, h, 'Айгуль', current_date - 5, current_date - 2, 'confirmed') returning id into b1;
  insert into public.bookings (listing_id, guest_id, host_id, guest_name, check_in, check_out, status)
  values ('rv-l1', g2, h, 'Бакыт', current_date + 5, current_date + 8, 'confirmed') returning id into b2;

  -- гость пишет отзыв
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.reviews (booking_id, direction, rating, scores, text) values (b1, 'guest', 5, '{"clean":5,"value":4}', 'Отлично!') returning id into gr;
  select count(*) into n from public.reviews where id = gr and published_at is not null and author_name = 'Айгуль';
  res := res || 'отзыв гостя открыт сразу=' || n || ' (1); ';
  begin
    insert into public.reviews (booking_id, direction, rating) values (b1, 'guest', 4);
    res := res || 'второй отзыв=ПРОШЛО(плохо); ';
  exception when others then res := res || 'второй отзыв=запрет ✓; ';
  end;
  begin
    insert into public.reviews (booking_id, direction, rating) values (b1, 'host', 4);
    res := res || 'гость пишет за хозяина=ПРОШЛО(плохо); ';
  exception when others then res := res || 'гость за хозяина=запрет ✓; ';
  end;
  select count(*) into n from public.my_review_tasks() where booking_id = b1 and my_rating = 5 and not theirs_written;
  res := res || 'задачи гостя=' || n || ' (1); ';

  -- чужой гость: будущая поездка и плохие оценки
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  begin
    insert into public.reviews (booking_id, direction, rating) values (b2, 'guest', 5);
    res := res || 'до выезда=ПРОШЛО(плохо); ';
  exception when others then res := res || 'до выезда=запрет ✓; ';
  end;
  begin
    insert into public.reviews (booking_id, direction, rating) values (b1, 'guest', 5);
    res := res || 'чужая бронь=ПРОШЛО(плохо); ';
  exception when others then res := res || 'чужая бронь=запрет ✓; ';
  end;
  select count(*) into n from public.reviews where id = gr;
  res := res || 'другой гость видит отзыв о жилье=' || n || ' (1); ';

  -- хозяин ещё не видит отзыв (вслепую), видит что «гость написал»
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  select count(*) into n from public.reviews where id = gr;
  res := res || 'хозяин видит сразу=' || n || ' (1); ';
  select count(*) into n from public.my_review_tasks() where booking_id = b1 and theirs_written and my_rating is null;
  res := res || 'хозяину «гость написал»=' || n || ' (1); ';
  begin
    insert into public.reviews (booking_id, direction, rating, scores) values (b1, 'host', 4, '{"rules":9}');
    res := res || 'оценка 9=ПРОШЛО(плохо); ';
  exception when others then res := res || 'оценка 9=запрет ✓; ';
  end;
  insert into public.reviews (booking_id, direction, rating, scores, text) values (b1, 'host', 4, '{"rules":5}', 'Хороший гость') returning id into hr;
  select count(*) into n from public.reviews where id in (gr, hr) and published_at is not null;
  res := res || 'оба открыты=' || n || ' (2); ';
  perform public.reply_review(gr, 'Спасибо!');
  begin
    perform public.reply_review(gr, 'Ещё раз');
    res := res || 'второй ответ=ПРОШЛО(плохо); ';
  exception when others then res := res || 'второй ответ=запрет ✓; ';
  end;
  begin
    perform public.reply_review(hr, 'чужой');
    res := res || 'ответ на отзыв не о себе=ПРОШЛО(плохо); ';
  exception when others then res := res || 'ответ не о себе=запрет ✓; ';
  end;
  select rating into x from public.guest_ratings(array[g]);
  res := res || 'рейтинг гостя для хозяина=' || coalesce(x::text, 'нет') || ' (4); ';

  -- сам гость: отзыв хозяина о себе не видит, рейтинг свой не видит, ответить не может, «хозяин написал» не знает
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  select count(*) into n from public.reviews where id = hr;
  res := res || 'гость видит отзыв о себе=' || n || ' (0); ';
  select count(*) into n from public.guest_ratings(array[g]);
  res := res || 'гость видит свой рейтинг=' || n || ' (0); ';
  begin
    perform public.reply_review(hr, 'не согласен');
    res := res || 'гость отвечает хозяину=ПРОШЛО(плохо); ';
  exception when others then res := res || 'гость отвечает=запрет ✓; ';
  end;
  select count(*) into n from public.my_review_tasks() where booking_id = b1 and theirs_written;
  res := res || 'гостю «хозяин написал»=' || n || ' (0); ';

  -- витрина и другой гость
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  select rating, reviews_count into x, n from public.listings_public where id = 'rv-l1';
  res := res || 'витрина=' || coalesce(x::text,'нет') || '/' || coalesce(n,0) || ' (5/1); ';
  select host_rating into x from public.listings_public where id = 'rv-l1';
  res := res || 'рейтинг хозяина=' || coalesce(x::text,'нет') || '; ';
  select count(*) into n from public.guest_ratings(array[g]);
  res := res || 'гость видит рейтинг другого гостя=' || n || ' (0); ';
  select count(*) into n from public.reviews where id = hr;
  res := res || 'гость читает отзыв о другом госте=' || n || ' (0); ';
  select count(*) into n from public.reviews where id = gr;
  res := res || 'отзыв о жилье открыт всем=' || n || ' (1); ';

  execute 'reset role';
  select count(*) into n from public.notifications where kind = 'review' and user_id = h;
  res := res || 'уведомлений гостю=' || (select count(*) from public.notifications where kind = 'review' and user_id = g) || ' (0), хозяину=' || n || ' (1); ';
  perform public.notify_review_reminders();
  select count(*) into n from public.bookings where id = b1 and status = 'completed';
  res := res || 'поездка завершена=' || n || ' (1)';
  raise exception 'ИТОГ: %', res;
end $$;
