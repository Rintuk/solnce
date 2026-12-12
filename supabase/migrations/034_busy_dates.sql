-- 034: подтверждённые брони занимают даты.
-- 1) listing_busy_dates(id) — занятые ночи объявления для календаря: закрытые хозяином + подтверждённые брони.
--    Отдаёт только даты (кто и почему занял — не видно), доступно всем, кто видит объявление.
-- 2) Новый запрос на даты, где уже есть подтверждённая бронь, — отклоняется.
-- 3) Хозяин не может подтвердить вторую бронь на пересекающиеся даты.

create or replace function public.listing_busy_dates(p_listing text)
returns setof date language sql stable security definer set search_path = public as $$
  with l as (
    select id, blocked_dates from public.listings
    where id = p_listing and (status = 'published' or owner_id = auth.uid())
  )
  select d from l, unnest(l.blocked_dates) d where d >= current_date
  union
  select generate_series(greatest(b.check_in, current_date), b.check_out - 1, interval '1 day')::date
  from public.bookings b join l on l.id = b.listing_id
  where b.status = 'confirmed' and b.check_out > current_date
  order by 1;
$$;
revoke all on function public.listing_busy_dates(text) from public;
grant execute on function public.listing_busy_dates(text) to anon, authenticated;

-- Пересечение с подтверждённой бронью (даты — ночи [check_in, check_out))
create or replace function public.bookings_busy_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() then return new; end if;
  if tg_op = 'UPDATE' and not (new.status = 'confirmed' and old.status is distinct from 'confirmed') then return new; end if;
  -- два одновременных подтверждения одного объявления идут по очереди
  perform pg_advisory_xact_lock(hashtext('booking:' || coalesce(new.listing_id, '')));
  if exists (
    select 1 from public.bookings b
    where b.listing_id = new.listing_id and b.id <> new.id and b.status = 'confirmed'
      and b.check_in < new.check_out and new.check_in < b.check_out
  ) then
    if tg_op = 'INSERT' then raise exception 'Даты заняты';
    else raise exception 'На эти даты уже есть подтверждённая бронь — сначала отмените её';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists bookings_busy_guard on public.bookings;
create trigger bookings_busy_guard before insert or update of status on public.bookings
  for each row execute function public.bookings_busy_guard();
