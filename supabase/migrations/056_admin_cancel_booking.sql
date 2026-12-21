-- 056: администратор отменяет бронь по обращению (гость не приехал, спор и т. п.).
-- Причина обязательна: её видят и гость, и хозяин. В обращении остаётся внутренняя заметка — кто и почему отменил.

alter table public.bookings drop constraint if exists bookings_cancelled_by_check;
alter table public.bookings add constraint bookings_cancelled_by_check check (cancelled_by in ('guest', 'host', 'support'));

-- Уведомления: об отмене поддержкой узнают обе стороны, с причиной
do $$
declare
  src text := pg_get_functiondef('public.bookings_notify()'::regprocedure);
  old_txt text := $t$if new.cancelled_by = 'guest' and old.status = 'pending' then$t$;
  new_txt text := $t$if new.cancelled_by = 'support' then
        perform public.notify(new.guest_id, 'booking_cancelled', 'Поддержка отменила бронь',
          coalesce(l.title, new.listing_title, 'Жильё') || ' · ' || dates || coalesce('. ' || new.cancel_reason, ''), '/trips', new.listing_id, null);
        perform public.notify(new.host_id, 'booking_cancelled', 'Поддержка отменила бронь',
          who || ' · ' || coalesce(l.title, new.listing_title, 'объект') || ' · ' || dates || coalesce('. ' || new.cancel_reason, ''), '/host', new.listing_id, null);
      elsif new.cancelled_by = 'guest' and old.status = 'pending' then$t$;
begin
  if position('Поддержка отменила бронь' in src) > 0 then return; end if;  -- уже применено
  if position(old_txt in src) = 0 then raise exception 'bookings_notify изменилась — текст для замены не найден'; end if;
  execute replace(src, old_txt, new_txt);
end $$;

create or replace function public.admin_cancel_booking(p_booking uuid, p_reason text, p_ticket uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
  why text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then raise exception 'Только для администратора'; end if;
  if char_length(why) < 5 then raise exception 'Напишите причину — её увидят гость и хозяин'; end if;
  if char_length(why) > 300 then raise exception 'Причина — не длиннее 300 символов'; end if;
  select * into b from public.bookings where id = p_booking for update;
  if b.id is null then raise exception 'Бронь не найдена'; end if;
  if b.status = 'cancelled' then raise exception 'Бронь уже отменена'; end if;

  update public.bookings set status = 'cancelled', cancelled_by = 'support', cancel_reason = why where id = b.id;

  if p_ticket is not null then
    insert into public.support_messages (ticket_id, author_id, from_staff, internal, body)
    select t.id, auth.uid(), true, true,
           'Бронь отменена: ' || coalesce(b.listing_title, 'жильё') || ' · ' || to_char(b.check_in, 'DD.MM') || '–' || to_char(b.check_out, 'DD.MM')
             || ' · гость ' || coalesce(nullif(b.guest_name, ''), '—') || '. Причина: ' || why
      from public.support_tickets t where t.id = p_ticket;
  end if;
end $$;
revoke all on function public.admin_cancel_booking(uuid, text, uuid) from public, anon;
grant execute on function public.admin_cancel_booking(uuid, text, uuid) to authenticated;

-- Проверка
select
  position('Поддержка отменила бронь' in pg_get_functiondef('public.bookings_notify()'::regprocedure)) > 0 as notify_ok,          -- ждём true
  position('uplace.listing_gone' in pg_get_functiondef('public.bookings_notify()'::regprocedure)) > 0 as old_texts_ok,            -- ждём true
  has_function_privilege('anon', 'public.admin_cancel_booking(uuid, text, uuid)', 'execute') as anon_can;                         -- ждём false
