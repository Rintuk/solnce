-- 035: отмена брони гостем.
-- • Запрос ещё не подтверждён — гость отзывает его сам (status → cancelled, cancelled_by = 'guest').
-- • Бронь подтверждена — гость только ПРОСИТ отменить (cancel_requested_at + причина); даты остаются занятыми.
--   Хозяин подтверждает отмену (status → cancelled) или оставляет бронь (запрос снимается).
-- • Гость может передумать и забрать свою просьбу, пока хозяин не ответил.
-- Уведомления: хозяину — о просьбе и об отзыве запроса; гостю — о решении хозяина.

alter table public.bookings
  add column if not exists cancel_requested_at timestamptz,
  add column if not exists cancel_reason text check (char_length(cancel_reason) <= 300),
  add column if not exists cancelled_by text check (cancelled_by in ('guest', 'host'));

-- Гость тоже может менять свою бронь — что именно, решает триггер ниже
drop policy if exists "bookings: guest updates" on public.bookings;
create policy "bookings: guest updates" on public.bookings
  for update to authenticated using (guest_id = auth.uid() and public.is_active());

create or replace function public.bookings_update_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  fixed text[] := array['status', 'updated_at', 'cancel_requested_at', 'cancel_reason', 'cancelled_by'];
begin
  if public.is_service() or public.is_admin() then return new; end if;
  if (to_jsonb(new) - fixed) is distinct from (to_jsonb(old) - fixed) then
    raise exception 'Менять можно только статус брони и отмену';
  end if;
  new.cancelled_by := old.cancelled_by;

  -- Гость
  if me = old.guest_id and me is distinct from old.host_id then
    if new.status is distinct from old.status then
      if old.status = 'pending' and new.status = 'cancelled' then
        new.cancelled_by := 'guest';
        new.cancel_requested_at := old.cancel_requested_at;
        new.cancel_reason := old.cancel_reason;
        return new;
      end if;
      raise exception 'Подтверждённую бронь отменяет хозяин — отправьте ему просьбу об отмене';
    end if;
    if new.cancel_requested_at is distinct from old.cancel_requested_at or new.cancel_reason is distinct from old.cancel_reason then
      if old.status <> 'confirmed' or old.check_out <= current_date then
        raise exception 'Попросить об отмене можно только подтверждённую предстоящую бронь';
      end if;
      if new.cancel_requested_at is not null then
        new.cancel_requested_at := now();
        new.cancel_reason := nullif(left(btrim(coalesce(new.cancel_reason, '')), 300), '');
      else
        new.cancel_reason := null;
      end if;
    end if;
    return new;
  end if;

  -- Хозяин
  if me is distinct from old.host_id then raise exception 'Менять запрос может только хозяин'; end if;
  -- просьбу об отмене хозяин может только снять (оставить бронь), но не создать и не переписать
  if new.cancel_requested_at is not null and new.cancel_requested_at is distinct from old.cancel_requested_at then
    raise exception 'Просьбу об отмене отправляет гость';
  end if;
  if new.cancel_requested_at is not null and new.cancel_reason is distinct from old.cancel_reason then
    raise exception 'Просьбу об отмене отправляет гость';
  end if;
  if new.status is distinct from old.status then
    if new.status not in ('confirmed', 'cancelled', 'completed') then raise exception 'Недопустимый статус'; end if;
    if new.status = 'cancelled' then
      new.cancelled_by := case when old.cancel_requested_at is not null then 'guest' else 'host' end;
      new.cancel_requested_at := old.cancel_requested_at;
      new.cancel_reason := old.cancel_reason;
    end if;
  elsif new.cancel_requested_at is null and old.cancel_requested_at is not null then
    new.cancel_reason := null;  -- хозяин оставил бронь в силе
  end if;
  return new;
end $$;

-- Уведомления о бронях: прежние + просьба об отмене, отзыв запроса гостем, решение хозяина
create or replace function public.bookings_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  l public.listings;
  r public.radars;
  dates text := to_char(new.check_in, 'DD.MM') || '–' || to_char(new.check_out, 'DD.MM');
  who text := coalesce(nullif(new.guest_name, ''), 'Гость');
begin
  select * into l from public.listings where id = new.listing_id;
  if tg_op = 'INSERT' then
    perform public.notify(new.host_id, 'booking_new', 'Новый запрос на бронь',
      who || ' · ' || coalesce(l.title, 'объект') || ' · ' || dates, '/host', new.listing_id, null);
  elsif old.status is distinct from new.status then
    if new.status = 'confirmed' then
      perform public.notify(new.guest_id, 'booking_confirmed', 'Бронь подтверждена 🎉',
        coalesce(l.title, 'Жильё') || ' · ' || dates || '. Адрес — в «Поездках»', '/trips', new.listing_id, null);
    elsif new.status = 'cancelled' then
      if new.cancelled_by = 'guest' and old.status = 'pending' then
        perform public.notify(new.host_id, 'booking_cancelled', 'Гость отозвал запрос',
          who || ' · ' || coalesce(l.title, 'объект') || ' · ' || dates, '/host', new.listing_id, null);
      elsif new.cancelled_by = 'guest' then
        perform public.notify(new.guest_id, 'booking_cancelled', 'Хозяин подтвердил отмену',
          coalesce(l.title, 'Жильё') || ' · ' || dates || '. Бронь отменена', '/trips', new.listing_id, null);
      else
        perform public.notify(new.guest_id, 'booking_cancelled', 'Бронь отменена',
          coalesce(l.title, 'Жильё') || ' · ' || dates, '/trips', new.listing_id, null);
      end if;
      -- освободились даты — радарам, которые их ждали
      if old.status = 'confirmed' and l.id is not null and l.status = 'published' then
        for r in select * from public.radars where active and coalesce(filters->>'checkIn', '') <> ''
                   and (filters->>'checkIn')::date < new.check_out and (filters->>'checkOut')::date > new.check_in loop
          continue when not public.radar_alive(r) or r.user_id = new.guest_id;
          continue when not public.radar_matches(r, l);
          perform public.notify(r.user_id, 'radar_dates', 'Радар: освободились даты — ' || coalesce(nullif(l.settlement, ''), 'Иссык-Куль'),
            l.title || ' свободно ' || to_char((r.filters->>'checkIn')::date, 'DD.MM') || '–' || to_char((r.filters->>'checkOut')::date, 'DD.MM'),
            '/property?id=' || l.id, l.id, 'radar_dates:' || r.id || ':' || l.id || ':' || current_date);
        end loop;
      end if;
    end if;
  elsif new.cancel_requested_at is not null and old.cancel_requested_at is null then
    perform public.notify(new.host_id, 'booking_cancelled', 'Гость просит отменить бронь',
      who || ' · ' || coalesce(l.title, 'объект') || ' · ' || dates || coalesce(' · «' || new.cancel_reason || '»', ''),
      '/host', new.listing_id, null);
  elsif new.cancel_requested_at is null and old.cancel_requested_at is not null and new.status = 'confirmed' then
    if auth.uid() = new.guest_id then
      perform public.notify(new.host_id, 'booking_confirmed', 'Гость передумал отменять',
        who || ' · ' || coalesce(l.title, 'объект') || ' · ' || dates || '. Бронь в силе', '/host', new.listing_id, null);
    else
      perform public.notify(new.guest_id, 'booking_confirmed', 'Хозяин оставил бронь в силе',
        coalesce(l.title, 'Жильё') || ' · ' || dates || '. Обсудите в чате', '/trips', new.listing_id, null);
    end if;
  end if;
  return new;
exception when others then
  return new;
end $$;
