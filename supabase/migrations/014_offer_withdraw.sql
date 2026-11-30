-- 014: срок предложения задаёт хозяин (от 1 часа до 14 дней, например «3 часа»),
--      и может досрочно отозвать предложение в любой момент
alter table public.offers drop constraint if exists offers_status_check;
alter table public.offers add constraint offers_status_check check (status in ('sent', 'accepted', 'declined', 'withdrawn'));

-- Отозвать: только своё и только пока гость не забронировал и не отказался
create or replace function public.withdraw_offer(p_offer uuid)
returns void language plpgsql security definer set search_path = public as $$
declare o public.offers;
begin
  select * into o from public.offers where id = p_offer;
  if o.id is null or o.host_id <> auth.uid() then raise exception 'Это не ваше предложение'; end if;
  if o.status = 'accepted' then raise exception 'Гость уже забронировал по этой цене'; end if;
  if o.status <> 'sent' then raise exception 'Предложение уже не действует'; end if;
  update public.offers set status = 'withdrawn' where id = o.id;
  -- уведомление о предложении в ленте гостя больше не актуально
  delete from public.notifications where dedupe_key = 'offer:' || o.id and read_at is null;
end $$;
revoke all on function public.withdraw_offer(uuid) from public, anon;
grant execute on function public.withdraw_offer(uuid) to authenticated;

-- Срок — p_hours (1…336 часов); после отзыва или окончания срока можно предложить заново
drop function if exists public.make_offer(uuid, text, integer, text);
create or replace function public.make_offer(p_radar uuid, p_listing text, p_price integer, p_message text default null, p_hours integer default 72)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  l public.listings;
  r public.radars;
  oid uuid;
  ci date; co date;
begin
  select * into l from public.listings where id = p_listing;
  if l.id is null or l.owner_id <> auth.uid() then raise exception 'Это не ваше объявление'; end if;
  if l.status <> 'published' then raise exception 'Объявление не опубликовано'; end if;
  select * into r from public.radars where id = p_radar;
  if r.id is null or public.radar_near(r, l) is null then raise exception 'Запрос гостя больше не актуален'; end if;
  if p_price is null or p_price < 500 then raise exception 'Укажите цену от 500 сом'; end if;
  if p_price >= l.price_per_night then raise exception 'Цена должна быть ниже обычной (% сом)', l.price_per_night; end if;
  if p_hours is null or p_hours < 1 or p_hours > 336 then raise exception 'Срок предложения — от 1 часа до 14 дней'; end if;
  if exists (select 1 from public.offers where radar_id = p_radar and listing_id = p_listing
             and (status in ('accepted', 'declined') or (status = 'sent' and expires_at > now()))) then
    raise exception 'Вы уже отправили предложение этому гостю';
  end if;
  -- отозванное или истёкшее — убираем, можно предложить заново
  delete from public.offers where radar_id = p_radar and listing_id = p_listing;
  ci := nullif(r.filters->>'checkIn', '')::date;
  co := nullif(r.filters->>'checkOut', '')::date;
  insert into public.offers (radar_id, listing_id, host_id, guest_id, price, check_in, check_out, message, expires_at)
  values (p_radar, p_listing, l.owner_id, r.user_id, p_price, ci, co, nullif(left(trim(coalesce(p_message, '')), 300), ''),
          now() + make_interval(hours => p_hours))
  returning id into oid;
  perform public.notify(r.user_id, 'offer', 'Хозяин предлагает цену для тебя: ' || p_price || ' сом/сутки',
    l.title || ' · ' || coalesce(nullif(l.settlement, ''), '') ||
      case when ci is not null then ' · ' || to_char(ci, 'DD.MM') || '–' || to_char(co, 'DD.MM') else '' end ||
      ' (обычно ' || l.price_per_night || '). Действует ' ||
      case when p_hours < 24 then p_hours || ' ч' else (p_hours / 24) || ' дн' end,
    '/property?id=' || l.id || '&offer=' || oid, l.id, 'offer:' || oid);
  return oid;
end $$;
revoke all on function public.make_offer(uuid, text, integer, text, integer) from public, anon;
grant execute on function public.make_offer(uuid, text, integer, text, integer) to authenticated;

-- Бронь по предложению — только пока оно действует
create or replace function public.bookings_offer_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare o public.offers;
begin
  if new.offer_id is null then return new; end if;
  select * into o from public.offers where id = new.offer_id;
  if o.id is null or o.guest_id <> new.guest_id or o.listing_id <> new.listing_id then
    raise exception 'Предложение недоступно';
  end if;
  if o.status = 'withdrawn' then raise exception 'Хозяин отозвал это предложение'; end if;
  if o.status <> 'sent' or o.expires_at < now() then raise exception 'Срок предложения истёк'; end if;
  if o.check_in is not null and (new.check_in <> o.check_in or new.check_out <> o.check_out) then
    raise exception 'Предложение действует только на даты % – %', to_char(o.check_in, 'DD.MM'), to_char(o.check_out, 'DD.MM');
  end if;
  update public.offers set status = 'accepted' where id = o.id;
  return new;
end $$;

-- «Спрос рядом»: срок предложения, чтобы хозяин видел, до какого числа оно действует
drop function if exists public.demand_for_host();
create or replace function public.demand_for_host()
returns table (radar_id uuid, listing_id text, listing_title text, listing_price integer, guests integer,
               check_in date, check_out date, budget integer, reason text, offer_id uuid, offer_price integer, offer_status text,
               offer_expires_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, l.id, l.title, l.price_per_night,
         nullif(r.filters->>'guests', '')::int,
         nullif(r.filters->>'checkIn', '')::date, nullif(r.filters->>'checkOut', '')::date,
         case when jsonb_typeof(r.filters->'priceMax') = 'number' then (r.filters->>'priceMax')::numeric::int end,
         public.radar_near(r, l),
         o.id, o.price,
         case when o.status = 'sent' and o.expires_at < now() then 'expired' else o.status end,
         o.expires_at, r.created_at
  from public.listings l
  join public.radars r on r.active and r.user_id <> l.owner_id
  left join public.offers o on o.radar_id = r.id and o.listing_id = l.id
  where l.owner_id = auth.uid() and l.status = 'published'
    and public.radar_near(r, l) is not null
  order by r.created_at desc
  limit 200;
$$;
revoke all on function public.demand_for_host() from public, anon;
grant execute on function public.demand_for_host() to authenticated;
