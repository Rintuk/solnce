-- 019: отзывы о гостях видят только хозяева (и администратор). Сам гость их не видит —
-- хозяину незачем угождать гостю, оценка честнее. Гостю не сообщаем, что хозяин написал отзыв, и ответить на него он не может.

drop policy if exists "reviews: users read" on public.reviews;
create policy "reviews: users read" on public.reviews for select to authenticated
  using (
    author_id = auth.uid() or public.is_admin()
    or ((published_at is not null or window_ends <= now()) and (
      direction = 'guest'
      or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'host')
    ))
  );

-- Рейтинг гостей — только хозяевам и администратору
create or replace function public.guest_ratings(ids uuid[])
returns table (guest_id uuid, rating numeric, reviews_count int)
language sql stable security definer set search_path = public as $$
  select r.target_id, round(avg(r.rating)::numeric, 2), count(*)::int
  from public.reviews r
  where r.direction = 'host' and r.target_id = any(ids[1:200]) and public.review_visible(r)
    and (public.is_admin() or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'host'))
  group by r.target_id;
$$;

-- Ответить можно только на отзыв гостя о жилье (хозяин отвечает гостю)
create or replace function public.reply_review(p_id uuid, p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.reviews;
begin
  if not public.is_active() then raise exception 'Аккаунт заблокирован'; end if;
  select * into r from public.reviews where id = p_id;
  if r.id is null or r.direction <> 'guest' or r.target_id is distinct from auth.uid() then raise exception 'Отвечать может хозяин, о чьём жилье отзыв'; end if;
  if not public.review_visible(r) then raise exception 'Отзыв ещё не открыт'; end if;
  if r.reply is not null then raise exception 'Ответ уже есть'; end if;
  if char_length(trim(coalesce(p_text, ''))) not between 1 and 1000 then raise exception 'Ответ — от 1 до 1000 символов'; end if;
  update public.reviews set reply = trim(p_text), reply_at = now() where id = p_id;
end $$;

-- Гостю не показываем, что хозяин уже написал о нём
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
         m.side = 'host' and exists (select 1 from public.reviews t where t.booking_id = m.id and t.direction = 'guest')
  from mine m
  left join public.listings l on l.id = m.listing_id
  left join public.reviews my on my.booking_id = m.id and my.direction = m.side
  order by m.check_out desc;
$$;

-- Уведомления об отзывах — только хозяину (об отзыве гостя); гостю об отзыве хозяина не пишем
create or replace function public.reviews_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if new.direction <> 'guest' then return new; end if;
  select title into t from public.listings where id = new.listing_id;
  if new.published_at is not null then
    perform public.notify(new.target_id, 'review', 'Отзыв гостя открыт',
      'Посмотрите, что гость написал' || coalesce(' о «' || t || '»', '') || ', и ответьте, если нужно',
      '/reviews', new.listing_id, 'review_open:' || new.booking_id || ':' || new.target_id);
  else
    perform public.notify(new.target_id, 'review', 'Гость оставил отзыв',
      'Оцените гостя — тогда отзыв откроется' || coalesce(' · ' || t, ''),
      '/reviews?b=' || new.booking_id, new.listing_id, 'review_new:' || new.id);
  end if;
  return new;
end $$;

