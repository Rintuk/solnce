-- 046: сумму брони и имя гостя считает база, а не браузер.
-- Раньше total и guest_name приходили от браузера гостя как есть: в обход сайта можно было прислать
-- любую сумму (0, 1 сом) и любое имя («Поддержка Uplace») — хозяин видел их в запросе и уведомлении.
-- Сумма — как quote() на сайте (packages/api-client): за каждые сутки особая цена периода → цена выходных
-- (пятница и суббота) → обычная; по предложению хозяина — его цена на все сутки; плюс уборка.
-- Имя — из профиля гостя.

create or replace function public.booking_total(l public.listings, p_in date, p_out date, p_offer uuid default null)
returns integer language plpgsql stable security definer set search_path = public as $$
declare
  d date;
  s jsonb;
  night numeric;
  offer_price integer;
  sum_n numeric := 0;
begin
  if p_in is null or p_out is null or p_out <= p_in then return 0; end if;
  if p_offer is not null then
    select price into offer_price from public.offers where id = p_offer and listing_id = l.id;
  end if;
  d := p_in;
  while d < p_out loop
    if offer_price is not null then
      night := offer_price;
    else
      night := null;
      if jsonb_typeof(l.seasonal_prices) = 'array' then
        for s in select * from jsonb_array_elements(l.seasonal_prices) loop
          if (s->>'from') <= to_char(d, 'YYYY-MM-DD') and to_char(d, 'YYYY-MM-DD') <= (s->>'to')
             and jsonb_typeof(s->'price') = 'number' and (s->>'price')::numeric > 0 then
            night := (s->>'price')::numeric;
            exit;
          end if;
        end loop;
      end if;
      if night is null and coalesce(l.weekend_price, 0) > 0 and extract(dow from d) in (5, 6) then
        night := l.weekend_price;
      end if;
      night := coalesce(night, l.price_per_night);
    end if;
    sum_n := sum_n + night;
    d := d + 1;
  end loop;
  return round(sum_n + coalesce(l.cleaning_fee, 0))::int;
end $$;
revoke all on function public.booking_total(public.listings, date, date, uuid) from public, anon, authenticated;

-- Имя триггера после bookings_insert_guard и bookings_offer_guard (по алфавиту): объявление и предложение уже проверены
create or replace function public.bookings_price_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare l public.listings;
begin
  if public.is_service() then return new; end if;
  select * into l from public.listings where id = new.listing_id;
  new.total := public.booking_total(l, new.check_in, new.check_out, new.offer_id);
  new.guest_name := coalesce(
    (select nullif(left(trim(full_name), 80), '') from public.profiles where id = new.guest_id), 'Гость');
  return new;
end $$;
revoke all on function public.bookings_price_guard() from public, anon, authenticated;
drop trigger if exists bookings_price_guard on public.bookings;
create trigger bookings_price_guard before insert on public.bookings
  for each row execute function public.bookings_price_guard();

-- Проверка
select (select count(*) from pg_trigger where tgname = 'bookings_price_guard') as trigger_ok,  -- ждём 1
       (select public.booking_total(l, date '2027-01-08', date '2027-01-10')
          from public.listings l where l.status = 'published' order by l.created_at limit 1) as sample_total; -- число > 0
