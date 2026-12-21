-- 053: поездку можно оценить и после удаления объявления.
-- Отзыв идёт в общий рейтинг хозяина (target_id), поэтому удалением объявления плохую оценку не обойти.
-- База такой отзыв и раньше принимала; здесь название жилья берётся из снимка в брони (051), если объявления уже нет.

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
  select m.id, m.side, m.listing_id, coalesce(l.title, m.listing_title),
         case when m.side = 'guest' then m.host_id else m.guest_id end,
         case when m.side = 'guest' then coalesce(nullif(l.host_name, ''), nullif(hp.full_name, ''), 'Хозяин') else coalesce(nullif(m.guest_name, ''), 'Гость') end,
         m.check_in, m.check_out, m.check_out + 14,
         my.rating, (my.id is not null and public.review_visible(my)),
         m.side = 'host' and exists (select 1 from public.reviews t where t.booking_id = m.id and t.direction = 'guest')
  from mine m
  left join public.listings l on l.id = m.listing_id
  left join public.profiles hp on hp.id = m.host_id
  left join public.reviews my on my.booking_id = m.id and my.direction = m.side
  order by m.check_out desc;
$$;

create or replace function public.reviews_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if new.direction <> 'guest' then return new; end if;
  select title into t from public.listings where id = new.listing_id;
  if t is null then select listing_title into t from public.bookings where id = new.booking_id; end if;
  perform public.notify(new.target_id, 'review', 'Новый отзыв гостя ' || repeat('★', new.rating),
    coalesce('«' || t || '». ', '') || 'Ответьте на отзыв и оцените гостя',
    '/reviews?b=' || new.booking_id, new.listing_id, 'review_new:' || new.id);
  return new;
end $$;

create or replace function public.notify_review_reminders()
returns void language plpgsql security definer set search_path = public as $$
declare b record; last boolean;
begin
  update public.bookings set status = 'completed' where status = 'confirmed' and check_out < current_date;
  for b in select bk.*, coalesce(l.title, bk.listing_title) as title from public.bookings bk left join public.listings l on l.id = bk.listing_id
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

-- Проверка: название из брони подставляют все три функции
select count(*) as functions_ok from pg_proc
 where pronamespace = 'public'::regnamespace and proname in ('my_review_tasks', 'reviews_notify', 'notify_review_reminders')
   and prosrc like '%listing_title%'; -- ждём 3
