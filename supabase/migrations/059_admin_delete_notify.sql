-- 059: администратор удаляет пользователя с действующей бронью — вторая сторона узнаёт об этом.
-- • Удаляют гостя: его запросы и действующие брони отменяются от имени поддержки, хозяин получает уведомление, даты свободны.
-- • Удаляют хозяина: запросы и будущие брони отменяются от имени поддержки, гость получает уведомление с причиной.
--   Если гость уже живёт — бронь не отменяется, но гость узнаёт, что аккаунта хозяина больше нет.
create or replace function public.admin_delete_user(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare b record;
begin
  if not public.is_admin() then raise exception 'Только для администратора'; end if;
  if p_user is null then raise exception 'Не указан пользователь'; end if;
  if p_user = auth.uid() then raise exception 'Себя удалить здесь нельзя'; end if;
  if exists (select 1 from public.profiles where id = p_user and role = 'admin') then
    raise exception 'Сначала снимите права администратора';
  end if;

  update public.bookings set status = 'cancelled', cancelled_by = 'support', cancel_reason = 'Аккаунт гостя удалён'
   where guest_id = p_user and status in ('pending', 'confirmed') and check_out > current_date;
  update public.bookings set status = 'cancelled', cancelled_by = 'support', cancel_reason = 'Аккаунт хозяина удалён'
   where host_id = p_user and check_out > current_date
     and (status = 'pending' or (status = 'confirmed' and check_in > current_date));
  -- тот же ключ, что в listings_cancel_bookings (054): её текст «Телефон хозяина — в Поездках» здесь был бы неправдой
  for b in select id, guest_id, listing_title, check_in, check_out from public.bookings
            where host_id = p_user and status = 'confirmed' and check_out > current_date loop
    perform public.notify(b.guest_id, 'booking_confirmed', 'Аккаунт хозяина удалён — ваша бронь не отменена',
      coalesce(nullif(b.listing_title, ''), 'Жильё') || ' · ' || to_char(b.check_in, 'DD.MM') || '–' || to_char(b.check_out, 'DD.MM')
        || '. Телефона хозяина в «Поездках» больше нет. Если нужна помощь, напишите в поддержку',
      '/support?new=1&topic=booking&booking=' || b.id, null, 'listing_gone:' || b.id);
  end loop;

  delete from public.listings where owner_id = p_user;
  delete from auth.users where id = p_user;
  if not found then raise exception 'Пользователь не найден'; end if;
end $$;

-- Проверка
select
  pg_get_functiondef('public.admin_delete_user(uuid)'::regprocedure) like '%Аккаунт гостя удалён%' as delete_ok,                -- ждём true
  has_function_privilege('anon', 'public.admin_delete_user(uuid)', 'execute') as anon_can,                                     -- ждём false
  (select count(*) from pg_constraint where conrelid = 'storage.objects'::regclass and confrelid = 'auth.users'::regclass) as files_fk; -- ждём 0
