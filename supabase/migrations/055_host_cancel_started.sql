-- 055: со дня заезда хозяин не отменяет подтверждённую бронь сам — только по просьбе гостя.
-- Иначе отменой можно было уйти от отзыва: об отменённой поездке его не оставить.
-- Запросы (ещё не подтверждены) и будущие брони хозяин отменяет, как раньше. Гость не приехал — через поддержку (администратор может).
-- Функция — из 043, добавлена одна проверка.

create or replace function public.bookings_update_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  fixed text[] := array['status', 'updated_at', 'cancel_requested_at', 'cancel_reason', 'cancelled_by'];
begin
  if public.is_service() or public.is_admin() then return new; end if;

  -- Объявление удалено → база отвязывает от него брони. Больше ничего не меняется.
  if old.listing_id is not null and new.listing_id is null
     and (to_jsonb(new) - array['listing_id', 'updated_at']) = (to_jsonb(old) - array['listing_id', 'updated_at'])
     and not exists (select 1 from public.listings l where l.id = old.listing_id) then
    return new;
  end if;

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
      if old.status = 'pending' then
        raise exception 'Подтвердить запрос может только хозяин';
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
      if old.status in ('confirmed', 'completed') and old.check_in <= current_date and old.cancel_requested_at is null then
        raise exception 'Поездка уже началась — отменить бронь можно только по просьбе гостя. Если гость не приехал, напишите в поддержку';
      end if;
      new.cancelled_by := case when old.cancel_requested_at is not null then 'guest' else 'host' end;
      new.cancel_requested_at := old.cancel_requested_at;
      new.cancel_reason := old.cancel_reason;
    end if;
  elsif new.cancel_requested_at is null and old.cancel_requested_at is not null then
    new.cancel_reason := null;  -- хозяин оставил бронь в силе
  end if;
  return new;
end $$;

-- Проверка
select count(*) as guard_ok from pg_proc where pronamespace = 'public'::regnamespace
  and proname = 'bookings_update_guard' and prosrc like '%Поездка уже началась%'; -- ждём 1
