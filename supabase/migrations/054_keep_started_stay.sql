-- 054: удаление объявления не отменяет поездку, которая уже началась.
-- Раньше хозяин мог удалить объявление, пока гость живёт: бронь отменялась, и оценить поездку было нельзя.
-- Теперь подтверждённая бронь со дня заезда остаётся в силе, гость получает уведомление, после выезда может оставить отзыв.
-- Отменяются, как раньше: запросы, будущие брони и брони, которые гость сам просил отменить.

create or replace function public.listings_cancel_bookings()
returns trigger language plpgsql security definer set search_path = public as $$
declare b record;
begin
  -- метка для уведомления: бронь отменена, потому что жильё снято
  perform set_config('uplace.listing_gone', old.id, true);
  update public.bookings
     set status = 'cancelled', cancelled_by = 'host'
   where listing_id = old.id
     and check_out > current_date
     and (status = 'pending'
          or (status = 'confirmed' and (check_in > current_date or cancel_requested_at is not null)));
  perform set_config('uplace.listing_gone', '', true);

  for b in select id, guest_id, check_in, check_out from public.bookings
            where listing_id = old.id and status = 'confirmed' and check_out > current_date loop
    perform public.notify(b.guest_id, 'booking_confirmed', 'Хозяин удалил объявление — ваша бронь в силе',
      coalesce(nullif(old.title, ''), 'Жильё') || ' · ' || to_char(b.check_in, 'DD.MM') || '–' || to_char(b.check_out, 'DD.MM')
        || '. Телефон хозяина — в «Поездках», после выезда можно оставить отзыв',
      '/trips', null, 'listing_gone:' || b.id);
  end loop;
  return old;
end $$;
revoke all on function public.listings_cancel_bookings() from public, anon, authenticated;

-- Проверка
select count(*) as trigger_ok from pg_trigger t join pg_proc p on p.oid = t.tgfoid
 where t.tgname = 'listings_cancel_bookings' and p.prosrc like '%listing_gone:%'; -- ждём 1
