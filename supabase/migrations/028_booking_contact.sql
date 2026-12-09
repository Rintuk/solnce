-- 028: телефон для быстрой связи — открывается второй стороне только после подтверждения брони
-- (как точный адрес в listing_address). Гость видит телефон хозяина, хозяин — телефон гостя.
-- В объявлениях, поиске и чатах телефона нет.

create or replace function public.booking_contact(p_booking uuid)
returns text language sql stable security definer set search_path = public as $$
  select nullif(trim(p.phone), '')
  from public.bookings b
  join public.profiles p on p.id = case when b.guest_id = auth.uid() then b.host_id else b.guest_id end
  where b.id = p_booking
    and b.status = 'confirmed'
    and public.is_active()
    and auth.uid() in (b.guest_id, b.host_id)
    and not coalesce(p.blocked, false);
$$;
revoke all on function public.booking_contact(uuid) from public, anon;
grant execute on function public.booking_contact(uuid) to authenticated;
