-- 045: удаление объявления не оставляет «зависших» броней и файлов.
-- • Перед удалением объявления все его предстоящие запросы и брони (ожидают / подтверждены, выезд позже сегодня)
--   отменяются от имени хозяина; гость получает уведомление «Хозяин снял жильё — бронь отменена».
--   Прошедшие брони остаются историей (объявление у них станет пустым, как и раньше).
-- • Уже зависшие брони без объявления (удалены до этой миграции) отменяются.
-- • Хранилище: владелец видит свои файлы в listing-photos и avatars (без этого Supabase молча
--   не удалял фото при удалении объявления и замене аватара — файлы копились).

-- ---------- Отмена броней при удалении объявления ----------
create or replace function public.listings_cancel_bookings()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- метка для уведомления: бронь отменена, потому что жильё снято
  perform set_config('uplace.listing_gone', old.id, true);
  update public.bookings
     set status = 'cancelled', cancelled_by = 'host'
   where listing_id = old.id
     and status in ('pending', 'confirmed')
     and check_out > current_date;
  perform set_config('uplace.listing_gone', '', true);
  return old;
end $$;
revoke all on function public.listings_cancel_bookings() from public, anon, authenticated;

drop trigger if exists listings_cancel_bookings on public.listings;
create trigger listings_cancel_bookings before delete on public.listings
  for each row execute function public.listings_cancel_bookings();

-- ---------- Текст уведомления гостю ----------
do $$
declare
  src text := pg_get_functiondef('public.bookings_notify()'::regprocedure);
  old_txt text := $t$perform public.notify(new.guest_id, 'booking_cancelled', 'Бронь отменена',$t$;
  new_txt text := $t$perform public.notify(new.guest_id, 'booking_cancelled',
          case when current_setting('uplace.listing_gone', true) = new.listing_id then 'Хозяин снял жильё — бронь отменена' else 'Бронь отменена' end,$t$;
  old_req text := $t$perform public.notify(new.guest_id, 'booking_cancelled', 'Хозяин подтвердил отмену',$t$;
  new_req text := $t$perform public.notify(new.guest_id, 'booking_cancelled',
          case when current_setting('uplace.listing_gone', true) = new.listing_id then 'Хозяин снял жильё — бронь отменена' else 'Хозяин подтвердил отмену' end,$t$;
begin
  if position('uplace.listing_gone' in src) > 0 then return; end if;  -- уже применено
  if position(old_txt in src) = 0 or position(old_req in src) = 0 then
    raise exception 'bookings_notify изменилась — текст для замены не найден';
  end if;
  execute replace(replace(src, old_txt, new_txt), old_req, new_req);
end $$;

-- ---------- Уже зависшие брони без объявления ----------
update public.bookings
   set status = 'cancelled', cancelled_by = 'host'
 where listing_id is null
   and status in ('pending', 'confirmed');

-- ---------- Хранилище: свои файлы видны владельцу (нужно, чтобы удаление работало) ----------
drop policy if exists "listing photos: owner reads" on storage.objects;
create policy "listing photos: owner reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: owner reads" on storage.objects;
create policy "avatars: owner reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Проверка
select
  (select count(*) from pg_trigger where tgname = 'listings_cancel_bookings') as trigger_ok,                       -- ждём 1
  position('uplace.listing_gone' in pg_get_functiondef('public.bookings_notify()'::regprocedure)) > 0 as notify_ok,  -- ждём true
  (select count(*) from public.bookings where listing_id is null and status in ('pending', 'confirmed')) as hanging,  -- ждём 0
  (select count(*) from pg_policies where tablename = 'objects' and policyname in ('listing photos: owner reads', 'avatars: owner reads')) as policies; -- ждём 2
