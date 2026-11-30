-- 013: «Спрос рядом» и персональные предложения хозяев
--
-- Хозяин видит радары гостей в своём посёлке (или пансионате), которые ПОЧТИ подходят к его объекту:
-- гостей помещается, но цена выше бюджета не больше чем на 30% или нужные даты заняты.
-- Имени и контактов гостя хозяин не видит. Может предложить цену только этому гостю (offers).
-- Гость бронирует по предложению — цена в брони персональная.

alter table public.radars add column if not exists share_with_hosts boolean not null default true;

/* ---------- Предложения ---------- */
create table if not exists public.offers (
  id          uuid primary key default gen_random_uuid(),
  radar_id    uuid not null references public.radars (id) on delete cascade,
  listing_id  text not null references public.listings (id) on delete cascade,
  host_id     uuid not null references auth.users (id) on delete cascade,
  guest_id    uuid not null references auth.users (id) on delete cascade,
  price       integer not null check (price between 500 and 10000000),   -- сом в сутки, только этому гостю
  check_in    date,
  check_out   date,
  message     text check (char_length(message) <= 300),
  status      text not null default 'sent' check (status in ('sent', 'accepted', 'declined')),
  expires_at  timestamptz not null default now() + interval '14 days',
  created_at  timestamptz not null default now(),
  unique (radar_id, listing_id)
);
create index if not exists offers_guest_idx on public.offers (guest_id, created_at desc);
create index if not exists offers_host_idx on public.offers (host_id, created_at desc);
alter table public.offers enable row level security;

drop policy if exists "offers: participants read" on public.offers;
create policy "offers: participants read" on public.offers
  for select to authenticated using (guest_id = auth.uid() or host_id = auth.uid() or public.is_admin());
-- гость может только отклонить
drop policy if exists "offers: guest declines" on public.offers;
create policy "offers: guest declines" on public.offers
  for update to authenticated using (guest_id = auth.uid()) with check (guest_id = auth.uid() and status = 'declined');
grant select on public.offers to authenticated;
grant update (status) on public.offers to authenticated;

-- уведомление о предложении
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'radar_new', 'radar_dates', 'radar_price', 'message', 'booking_new', 'booking_confirmed', 'booking_cancelled',
  'trip_reminder', 'moderation', 'offer'));

/* ---------- Почти подходит: тот же посёлок/пансионат, цена до +30% или заняты даты ---------- */
-- reason: 'price' — дороже бюджета (не больше 30%), 'dates' — заняты даты, 'both'; null — не «почти»
create or replace function public.radar_near(r public.radars, l public.listings)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  f jsonb := r.filters;
  q text := lower(trim(coalesce(f->>'query', '')));
  budget numeric;
  over_price boolean := false;
  busy boolean := false;
begin
  if not public.radar_alive(r) or not r.share_with_hosts or l.status <> 'published' or l.owner_id = r.user_id then return null; end if;
  -- место: в радаре указан посёлок или пансионат, и объект там
  if q = '' then return null; end if;
  if position(q in lower(coalesce(l.settlement, ''))) = 0
     and position(q in lower(coalesce(l.resort, ''))) = 0
     and position(lower(coalesce(nullif(l.settlement, ''), '—')) in q) = 0 then
    return null;
  end if;
  if jsonb_typeof(f->'guests') = 'number' and l.guests_max < (f->>'guests')::int then return null; end if;
  if jsonb_typeof(f->'types') = 'array' and jsonb_array_length(f->'types') > 0 and not (f->'types') ? l.type then return null; end if;
  if jsonb_typeof(f->'priceMax') = 'number' then
    budget := (f->>'priceMax')::numeric;
    if l.price_per_night > budget then
      if l.price_per_night > budget * 1.3 then return null; end if;
      over_price := true;
    end if;
  end if;
  if coalesce(f->>'checkIn', '') <> '' and coalesce(f->>'checkOut', '') <> '' then
    busy := not public.listing_free(l, (f->>'checkIn')::date, (f->>'checkOut')::date);
  end if;
  if over_price and busy then return 'both'; end if;
  if over_price then return 'price'; end if;
  if busy then return 'dates'; end if;
  return null; -- подходит полностью — гостю и так придёт радар
exception when others then
  return null;
end $$;

/* ---------- Спрос рядом для хозяина ---------- */
create or replace function public.demand_for_host()
returns table (radar_id uuid, listing_id text, listing_title text, listing_price integer, guests integer,
               check_in date, check_out date, budget integer, reason text, offer_price integer, offer_status text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, l.id, l.title, l.price_per_night,
         nullif(r.filters->>'guests', '')::int,
         nullif(r.filters->>'checkIn', '')::date, nullif(r.filters->>'checkOut', '')::date,
         case when jsonb_typeof(r.filters->'priceMax') = 'number' then (r.filters->>'priceMax')::numeric::int end,
         public.radar_near(r, l),
         o.price, o.status, r.created_at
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

/* ---------- Предложить цену гостю ---------- */
create or replace function public.make_offer(p_radar uuid, p_listing text, p_price integer, p_message text default null)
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
  if exists (select 1 from public.offers where radar_id = p_radar and listing_id = p_listing) then
    raise exception 'Вы уже отправили предложение этому гостю';
  end if;
  ci := nullif(r.filters->>'checkIn', '')::date;
  co := nullif(r.filters->>'checkOut', '')::date;
  insert into public.offers (radar_id, listing_id, host_id, guest_id, price, check_in, check_out, message)
  values (p_radar, p_listing, l.owner_id, r.user_id, p_price, ci, co, nullif(left(trim(coalesce(p_message, '')), 300), ''))
  returning id into oid;
  perform public.notify(r.user_id, 'offer', 'Хозяин предлагает цену для тебя: ' || p_price || ' сом/сутки',
    l.title || ' · ' || coalesce(nullif(l.settlement, ''), '') ||
      case when ci is not null then ' · ' || to_char(ci, 'DD.MM') || '–' || to_char(co, 'DD.MM') else '' end ||
      ' (обычно ' || l.price_per_night || ')',
    '/property?id=' || l.id || '&offer=' || oid, l.id, 'offer:' || oid);
  return oid;
end $$;
revoke all on function public.make_offer(uuid, text, integer, text) from public, anon;
grant execute on function public.make_offer(uuid, text, integer, text) to authenticated;

/* ---------- Бронь по предложению ---------- */
alter table public.bookings add column if not exists offer_id uuid references public.offers (id) on delete set null;

create or replace function public.bookings_offer_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare o public.offers;
begin
  if new.offer_id is null then return new; end if;
  select * into o from public.offers where id = new.offer_id;
  if o.id is null or o.guest_id <> new.guest_id or o.listing_id <> new.listing_id then
    raise exception 'Предложение недоступно';
  end if;
  if o.status = 'declined' or o.expires_at < now() then raise exception 'Срок предложения истёк'; end if;
  if o.check_in is not null and (new.check_in <> o.check_in or new.check_out <> o.check_out) then
    raise exception 'Предложение действует только на даты % – %', to_char(o.check_in, 'DD.MM'), to_char(o.check_out, 'DD.MM');
  end if;
  update public.offers set status = 'accepted' where id = o.id;
  return new;
end $$;
-- после основной проверки брони (имена триггеров идут по алфавиту: bookings_insert_guard → bookings_offer_guard)
drop trigger if exists bookings_offer_guard on public.bookings;
create trigger bookings_offer_guard before insert on public.bookings
  for each row execute function public.bookings_offer_guard();
