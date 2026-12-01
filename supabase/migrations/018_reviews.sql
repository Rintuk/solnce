-- 018: отзывы и рейтинги в обе стороны.
-- Гость оценивает жильё и хозяина, хозяин оценивает гостя. Писать можно только после настоящей поездки:
-- бронь подтверждена, дата выезда наступила, и не позже 14 дней после выезда. Один отзыв на бронь с каждой стороны.
-- Отзывы «вслепую»: они открываются, когда написали оба или когда 14 дней прошли (никто не подстраивается под чужую оценку).
-- Отзывы о жилье видят все, отзывы о гостях видят хозяева (и сам гость). Ответить на отзыв о себе можно один раз.

create table if not exists public.reviews (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid references public.bookings (id) on delete set null,
  direction    text not null check (direction in ('guest', 'host')), -- guest — гость о жилье и хозяине; host — хозяин о госте
  author_id    uuid default auth.uid() references auth.users (id) on delete set null,
  target_id    uuid references auth.users (id) on delete cascade,
  listing_id   text references public.listings (id) on delete set null,
  author_name  text not null default '' check (char_length(author_name) <= 80),
  rating       smallint not null check (rating between 1 and 5),
  scores       jsonb not null default '{}'::jsonb,
  text         text not null default '' check (char_length(text) <= 1000),
  reply        text check (char_length(reply) between 1 and 1000),
  reply_at     timestamptz,
  stay_month   date,
  window_ends  timestamptz not null default now(),
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  unique (booking_id, direction)
);
create index if not exists reviews_listing_idx on public.reviews (listing_id) where direction = 'guest';
create index if not exists reviews_target_idx on public.reviews (target_id);
alter table public.reviews enable row level security;

-- Отзыв открыт: написали оба или срок вышел
create or replace function public.review_visible(r public.reviews)
returns boolean language sql stable as $$
  select r.published_at is not null or r.window_ends <= now();
$$;

-- Новый отзыв: проверяем поездку, сами ставим автора, адресата и объявление; оценки по пунктам — 1…5
create or replace function public.reviews_insert_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
  allowed text[];
  other uuid;
begin
  if public.is_service() then return new; end if;
  if not public.is_active() then raise exception 'Аккаунт заблокирован'; end if;
  select * into b from public.bookings where id = new.booking_id;
  if b.id is null then raise exception 'Бронь не найдена'; end if;
  if b.status not in ('confirmed', 'completed') then raise exception 'Отзыв можно оставить только после подтверждённой брони'; end if;
  if b.check_out > current_date then raise exception 'Отзыв можно оставить после выезда'; end if;
  if current_date > b.check_out + 14 then raise exception 'Срок для отзыва прошёл — 14 дней после выезда'; end if;

  new.author_id := auth.uid();
  if new.direction = 'guest' then
    if b.guest_id is distinct from auth.uid() then raise exception 'Отзыв о жилье пишет гость этой брони'; end if;
    new.target_id := b.host_id;
    allowed := array['clean', 'accuracy', 'communication', 'value'];
  else
    if b.host_id is distinct from auth.uid() then raise exception 'Отзыв о госте пишет хозяин этой брони'; end if;
    new.target_id := b.guest_id;
    allowed := array['clean', 'communication', 'rules'];
  end if;

  if jsonb_typeof(new.scores) <> 'object'
     or exists (select 1 from jsonb_each(new.scores) e
                where not (e.key = any(allowed)) or jsonb_typeof(e.value) <> 'number' or e.value::text !~ '^[1-5]$') then
    raise exception 'Неверные оценки';
  end if;

  new.listing_id := b.listing_id;
  new.author_name := coalesce((select nullif(split_part(trim(full_name), ' ', 1), '') from public.profiles where id = auth.uid()), '');
  new.text := trim(new.text);
  new.reply := null;
  new.reply_at := null;
  new.stay_month := date_trunc('month', b.check_out)::date;
  new.window_ends := (b.check_out + 15)::timestamptz;
  new.created_at := now();
  new.published_at := null;

  -- вторая сторона уже написала — открываем оба отзыва
  select id into other from public.reviews where booking_id = new.booking_id and direction <> new.direction;
  if other is not null then
    new.published_at := now();
    update public.reviews set published_at = now() where id = other and published_at is null;
  end if;
  return new;
end $$;
drop trigger if exists reviews_insert_guard on public.reviews;
create trigger reviews_insert_guard before insert on public.reviews
  for each row execute function public.reviews_insert_guard();

-- Чтение: свои — всегда; открытые отзывы о жилье — всем; открытые отзывы о гостях — хозяевам и самому гостю
drop policy if exists "reviews: anon reads" on public.reviews;
create policy "reviews: anon reads" on public.reviews for select to anon
  using (direction = 'guest' and (published_at is not null or window_ends <= now()));
drop policy if exists "reviews: users read" on public.reviews;
create policy "reviews: users read" on public.reviews for select to authenticated
  using (
    author_id = auth.uid() or public.is_admin()
    or ((published_at is not null or window_ends <= now()) and (
      direction = 'guest' or target_id = auth.uid()
      or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'host')
    ))
  );
drop policy if exists "reviews: author writes" on public.reviews;
create policy "reviews: author writes" on public.reviews for insert to authenticated
  with check (author_id = auth.uid());
drop policy if exists "reviews: admin deletes" on public.reviews;
create policy "reviews: admin deletes" on public.reviews for delete to authenticated
  using (public.is_admin());

grant select on public.reviews to anon, authenticated;
grant insert (booking_id, direction, rating, scores, text) on public.reviews to authenticated;
grant delete on public.reviews to authenticated;

-- Ответ на открытый отзыв о себе — один раз
create or replace function public.reply_review(p_id uuid, p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.reviews;
begin
  if not public.is_active() then raise exception 'Аккаунт заблокирован'; end if;
  select * into r from public.reviews where id = p_id;
  if r.id is null or r.target_id is distinct from auth.uid() then raise exception 'Отвечать может тот, о ком отзыв'; end if;
  if not public.review_visible(r) then raise exception 'Отзыв ещё не открыт'; end if;
  if r.reply is not null then raise exception 'Ответ уже есть'; end if;
  if char_length(trim(coalesce(p_text, ''))) not between 1 and 1000 then raise exception 'Ответ — от 1 до 1000 символов'; end if;
  update public.reviews set reply = trim(p_text), reply_at = now() where id = p_id;
end $$;
revoke all on function public.reply_review(uuid, text) from public, anon;
grant execute on function public.reply_review(uuid, text) to authenticated;

-- Поездки, о которых можно (или уже) написать отзыв: последние 60 дней после выезда
create or replace function public.my_review_tasks()
returns table (booking_id uuid, side text, listing_id text, listing_title text, other_id uuid, other_name text,
               check_in date, check_out date, deadline date, my_rating smallint, my_open boolean, theirs_written boolean)
language sql stable security definer set search_path = public as $$
  with mine as (
    select b.*, case when b.guest_id = auth.uid() then 'guest' else 'host' end as side
    from public.bookings b
    where (b.guest_id = auth.uid() or b.host_id = auth.uid())
      and b.status in ('confirmed', 'completed')
      and b.check_out <= current_date and b.check_out > current_date - 60
  )
  select m.id, m.side, m.listing_id, l.title,
         case when m.side = 'guest' then m.host_id else m.guest_id end,
         case when m.side = 'guest' then coalesce(nullif(l.host_name, ''), 'Хозяин') else coalesce(nullif(m.guest_name, ''), 'Гость') end,
         m.check_in, m.check_out, m.check_out + 14,
         my.rating, (my.id is not null and public.review_visible(my)),
         exists (select 1 from public.reviews t where t.booking_id = m.id and t.direction <> m.side)
  from mine m
  left join public.listings l on l.id = m.listing_id
  left join public.reviews my on my.booking_id = m.id and my.direction = m.side
  order by m.check_out desc;
$$;
revoke all on function public.my_review_tasks() from public, anon;
grant execute on function public.my_review_tasks() to authenticated;

-- Рейтинг гостей — хозяевам (и самому гостю): средняя и число открытых отзывов
create or replace function public.guest_ratings(ids uuid[])
returns table (guest_id uuid, rating numeric, reviews_count int)
language sql stable security definer set search_path = public as $$
  select r.target_id, round(avg(r.rating)::numeric, 2), count(*)::int
  from public.reviews r
  where r.direction = 'host' and r.target_id = any(ids[1:200]) and public.review_visible(r)
    and (public.is_admin() or r.target_id = auth.uid()
         or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'host'))
  group by r.target_id;
$$;
revoke all on function public.guest_ratings(uuid[]) from public, anon;
grant execute on function public.guest_ratings(uuid[]) to authenticated;

-- Витрина: те же поля + рейтинг объявления и хозяина (новые колонки — в конце)
create or replace view public.listings_public as
  select l.id, l.type, l.scene, l.settlement, l.region, l.resort, l.area,
         round(l.lat::numeric, 2)::double precision as lat, round(l.lng::numeric, 2)::double precision as lng,
         l.beach_distance_m, l.images, l.title, l.description,
         l.guests_max, l.bedrooms, l.beds, l.baths, l.area_m2, l.amenities, l.experiences, l.experience_prices, l.custom_amenities, l.custom_experiences, l.rules, l.custom_rules, l.custom_fees,
         l.price_per_night, l.cleaning_fee, l.weekend_price, l.seasonal_prices, l.min_nights, l.free_cancellation, l.blocked_dates, l.created_at, l.updated_at,
         l.host_name, l.host_languages,
         coalesce(lr.rating, 0)::double precision as rating, coalesce(lr.cnt, 0) as reviews_count,
         coalesce(hr.rating, 0)::double precision as host_rating, coalesce(hr.cnt, 0) as host_reviews_count
  from public.listings l
  join public.profiles pr on pr.id = l.owner_id
  left join lateral (
    select round(avg(r.rating)::numeric, 2) as rating, count(*)::int as cnt from public.reviews r
    where r.listing_id = l.id and r.direction = 'guest' and public.review_visible(r)
  ) lr on true
  left join lateral (
    select round(avg(r.rating)::numeric, 2) as rating, count(*)::int as cnt from public.reviews r
    where r.target_id = l.owner_id and r.direction = 'guest' and public.review_visible(r)
  ) hr on true
  where l.status = 'published' and not pr.blocked;
grant select on public.listings_public to anon, authenticated;

-- Уведомления об отзывах
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'radar_new', 'radar_dates', 'radar_price', 'message', 'booking_new', 'booking_confirmed', 'booking_cancelled',
  'trip_reminder', 'moderation', 'offer', 'demand', 'review'));

create or replace function public.reviews_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  select title into t from public.listings where id = new.listing_id;
  if new.published_at is not null then
    perform public.notify(new.target_id, 'review', 'Отзывы открыты',
      'Вы оба оставили отзывы — посмотрите, что о вас написали' || coalesce(' · ' || t, ''),
      '/reviews', new.listing_id, 'review_open:' || new.booking_id || ':' || new.target_id);
  else
    perform public.notify(new.target_id, 'review',
      case when new.direction = 'guest' then 'Гость оставил отзыв' else 'Хозяин оставил отзыв о поездке' end,
      'Оставьте свой отзыв — тогда откроются оба' || coalesce(' · ' || t, ''),
      '/reviews?b=' || new.booking_id, new.listing_id, 'review_new:' || new.id);
  end if;
  return new;
end $$;
drop trigger if exists reviews_notify on public.reviews;
create trigger reviews_notify after insert on public.reviews
  for each row execute function public.reviews_notify();

-- Каждый день: завершаем прошедшие поездки и просим оставить отзыв (на следующий день после выезда и за 3 дня до конца срока)
create or replace function public.notify_review_reminders()
returns void language plpgsql security definer set search_path = public as $$
declare b record; last boolean;
begin
  update public.bookings set status = 'completed' where status = 'confirmed' and check_out < current_date;
  for b in select bk.*, l.title from public.bookings bk left join public.listings l on l.id = bk.listing_id
           where bk.status = 'completed' and bk.check_out in (current_date - 1, current_date - 11) loop
    last := b.check_out = current_date - 11;
    if not exists (select 1 from public.reviews where booking_id = b.id and direction = 'guest') then
      perform public.notify(b.guest_id, 'review', case when last then 'Осталось 3 дня, чтобы оставить отзыв' else 'Как прошла поездка?' end,
        'Оцени ' || coalesce(b.title, 'жильё') || ' — это поможет другим гостям', '/reviews?b=' || b.id, b.listing_id,
        'review_ask:' || b.id || ':guest:' || last);
    end if;
    if not exists (select 1 from public.reviews where booking_id = b.id and direction = 'host') then
      perform public.notify(b.host_id, 'review', case when last then 'Осталось 3 дня, чтобы оценить гостя' else 'Оцените гостя' end,
        coalesce(nullif(b.guest_name, ''), 'Гость') || ' · ' || coalesce(b.title, 'объект') || '. Ваш отзыв увидят другие хозяева',
        '/reviews?b=' || b.id, b.listing_id, 'review_ask:' || b.id || ':host:' || last);
    end if;
  end loop;
end $$;
revoke all on function public.notify_review_reminders() from public, anon, authenticated;

-- каждый день в 10:00 по Бишкеку (04:00 UTC)
select cron.unschedule(jobid) from cron.job where jobname = 'solnce-review-reminders';
select cron.schedule('solnce-review-reminders', '0 4 * * *', 'select public.notify_review_reminders()');
