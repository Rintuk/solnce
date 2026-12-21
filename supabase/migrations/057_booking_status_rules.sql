-- 057: строгие переходы статуса брони (проверка логики после 051–056).
-- • Хозяин не может вернуть отменённую бронь, сам отметить поездку завершённой (за неё начисляются баллы),
--   подтвердить запрос на прошедшие даты и отменить бронь после выезда (даже по старой просьбе гостя — иначе гость терял отзыв).
-- • Администратор со своими объектами: записывается, кто отменил бронь.
-- • Хозяин, у которого есть брони, может удалить аккаунт (раньше мешали проверка брони и порядок удаления).
-- • Уведомления о брони по удалённому объявлению — с названием жилья из брони.

create or replace function public.bookings_update_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  fixed text[] := array['status', 'updated_at', 'cancel_requested_at', 'cancel_reason', 'cancelled_by'];
begin
  if public.is_service() then return new; end if;

  -- Объявление удаляют: отмену проводит сама база (listings_cancel_bookings, 054)
  if new.status = 'cancelled' and old.status in ('pending', 'confirmed')
     and current_setting('uplace.listing_gone', true) = old.listing_id then
    new.cancelled_by := case when old.cancel_requested_at is not null then 'guest' else 'host' end;
    return new;
  end if;

  if public.is_admin() then
    -- у администратора бывают и свои объекты: кто отменил, записываем и для него (admin_cancel_booking ставит 'support' сама)
    if new.status = 'cancelled' and old.status <> 'cancelled' and new.cancelled_by is not distinct from old.cancelled_by then
      new.cancelled_by := case when me = old.guest_id or old.cancel_requested_at is not null then 'guest'
                               when me = old.host_id then 'host' else 'support' end;
    end if;
    return new;
  end if;

  -- Хозяин удалил аккаунт → база отвязывает его от броней. Больше ничего не меняется.
  if old.host_id is not null and new.host_id is null
     and (to_jsonb(new) - array['host_id', 'updated_at']) = (to_jsonb(old) - array['host_id', 'updated_at'])
     and not exists (select 1 from auth.users u where u.id = old.host_id) then
    return new;
  end if;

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
    -- запрос → подтвердить или отменить; подтверждённую → отменить. Завершает поездку только база, отменённую вернуть нельзя
    if not ((old.status = 'pending' and new.status in ('confirmed', 'cancelled')) or (old.status = 'confirmed' and new.status = 'cancelled')) then
      raise exception 'Статус этой брони уже нельзя изменить';
    end if;
    if new.status = 'confirmed' and old.check_out <= current_date then
      raise exception 'Даты уже прошли — подтвердить бронь нельзя';
    end if;
    if new.status = 'cancelled' then
      if old.status = 'confirmed' and old.check_out <= current_date then
        raise exception 'Поездка уже закончилась — отменить бронь нельзя. Если гость не приехал, напишите в поддержку';
      end if;
      if old.status = 'confirmed' and old.check_in <= current_date and old.cancel_requested_at is null then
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

do $$
declare src text := pg_get_functiondef('public.bookings_notify()'::regprocedure);
begin
  src := replace(src, $t$coalesce(l.title, 'Жильё')$t$, $t$coalesce(l.title, new.listing_title, 'Жильё')$t$);
  src := replace(src, $t$coalesce(l.title, 'объект')$t$, $t$coalesce(l.title, new.listing_title, 'объект')$t$);
  execute src;
end $$;

-- Удаление аккаунта: сначала объявления (брони отменяются, гости получают уведомления), потом сам пользователь.
-- Всё сразу каскадом база делала в неудачном порядке: бронь ссылалась на уже удалённого хозяина.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Нужно войти'; end if;
  if public.is_admin() then raise exception 'Аккаунт администратора удаляется вручную'; end if;
  delete from public.listings where owner_id = me;
  delete from auth.users where id = me;
end $$;

create or replace function public.admin_delete_user(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Только для администратора'; end if;
  if p_user is null then raise exception 'Не указан пользователь'; end if;
  if p_user = auth.uid() then raise exception 'Себя удалить здесь нельзя'; end if;
  if exists (select 1 from public.profiles where id = p_user and role = 'admin') then
    raise exception 'Сначала снимите права администратора';
  end if;
  delete from public.listings where owner_id = p_user;
  delete from auth.users where id = p_user;
  if not found then raise exception 'Пользователь не найден'; end if;
end $$;

-- Проверка
select
  pg_get_functiondef('public.bookings_update_guard()'::regprocedure) like '%уже нельзя изменить%' as guard_ok,                    -- ждём true
  pg_get_functiondef('public.bookings_notify()'::regprocedure) not like '%coalesce(l.title, ''%' as titles_ok,                    -- ждём true
  pg_get_functiondef('public.bookings_notify()'::regprocedure) like '%Поддержка отменила бронь%' as support_ok,                   -- ждём true
  (select count(*) from public.bookings where status = 'pending' and check_out <= current_date) as stale_requests;                -- для сведения
