-- 029: купоны партнёров (кафе, прокат, экскурсии) — 10 декабря 2026.
-- Гость берёт купон → показывает QR → официант наводит камеру, вводит ПИН точки → «Погасить».
-- Партнёров, точки и акции заводит администратор. Цена акции фиксированная (поле price, для учёта).

create extension if not exists pgcrypto with schema extensions;

/* ---------- Партнёры и точки ---------- */
create table if not exists public.partners (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(btrim(name)) between 2 and 80),
  contact      text not null default '' check (char_length(contact) <= 120),   -- только для администратора
  fails        smallint not null default 0,                                     -- неверные ПИНы подряд
  fail_since   timestamptz,
  locked_until timestamptz,                                                     -- пауза после 5 ошибок
  created_at   timestamptz not null default now()
);

create table if not exists public.partner_points (
  id         uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 2 and 80),
  address    text not null default '' check (char_length(address) <= 160),
  pin_hash   text,                                                              -- bcrypt; сам ПИН не храним
  created_at timestamptz not null default now()
);
create index if not exists partner_points_partner on public.partner_points (partner_id);

/* ---------- Акции ---------- */
create table if not exists public.promos (
  id          uuid primary key default gen_random_uuid(),
  partner_id  uuid not null references public.partners (id) on delete cascade,
  offer       text not null check (char_length(btrim(offer)) between 2 and 60),   -- «−15% на всё меню»
  terms       text not null default '' check (char_length(terms) <= 300),          -- «кроме алкоголя и табака»
  city        text check (char_length(city) <= 60),                                -- где показывать; пусто — везде
  starts      date not null default current_date,
  ends        date not null,
  days        smallint[] not null default '{1,2,3,4,5,6,7}',                       -- дни недели, 1 = пн
  hour_from   smallint check (hour_from between 0 and 23),
  hour_to     smallint check (hour_to between 1 and 24),
  coupon_days smallint not null default 7 check (coupon_days between 1 and 60),   -- срок жизни купона
  total_limit integer not null default 100 check (total_limit between 1 and 100000),
  per_user    smallint not null default 1 check (per_user between 1 and 10),
  price       integer check (price >= 0),                                          -- фикс. цена акции, сом
  paid        boolean not null default false,
  paused      boolean not null default false,
  views       integer not null default 0,
  clicks      integer not null default 0,
  created_at  timestamptz not null default now(),
  check (ends >= starts),
  check ((hour_from is null) = (hour_to is null) and (hour_from is null or hour_to > hour_from))
);

/* ---------- Купоны ---------- */
create table if not exists public.coupons (
  id          uuid primary key default gen_random_uuid(),
  promo_id    uuid not null references public.promos (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  token       text not null unique,                     -- в QR (32 знака, угадать нельзя)
  code        text not null unique,                     -- короткий код для ручного ввода (8 знаков)
  status      text not null default 'issued' check (status in ('issued', 'redeemed')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  redeemed_at timestamptz,
  point_id    uuid references public.partner_points (id) on delete set null
);
create index if not exists coupons_promo on public.coupons (promo_id, status);
create index if not exists coupons_user on public.coupons (user_id, created_at desc);

alter table public.partners enable row level security;
alter table public.partner_points enable row level security;
alter table public.promos enable row level security;
alter table public.coupons enable row level security;

drop policy if exists "partners: admin" on public.partners;
create policy "partners: admin" on public.partners for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "partner_points: admin" on public.partner_points;
create policy "partner_points: admin" on public.partner_points for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "promos: admin" on public.promos;
create policy "promos: admin" on public.promos for all using (public.is_admin()) with check (public.is_admin());
-- купоны: свои видит гость, все — администратор; создаются и гасятся только функциями ниже
drop policy if exists "coupons: own or admin" on public.coupons;
create policy "coupons: own or admin" on public.coupons for select using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.coupons from anon, authenticated;
grant select on public.coupons to authenticated;
grant select, insert, update, delete on public.partners, public.partner_points, public.promos to authenticated;

/* ---------- Акция идёт? (по Бишкеку) ---------- */
create or replace function public.promo_live(p public.promos)
returns boolean language sql stable set search_path = public as $$
  select not p.paused
     and (now() at time zone 'Asia/Bishkek')::date between p.starts and p.ends
     and (select count(*) from public.coupons c where c.promo_id = p.id) < p.total_limit;
$$;

-- Гостям — только идущие акции, без цены и служебных полей
create or replace view public.promos_public as
  select p.id, pa.name as partner, p.offer, p.terms, p.city, p.ends, p.days, p.hour_from, p.hour_to,
         p.coupon_days, p.per_user,
         p.total_limit - (select count(*) from public.coupons c where c.promo_id = p.id) as left_count,
         p.total_limit
  from public.promos p join public.partners pa on pa.id = p.partner_id
  where public.promo_live(p);
grant select on public.promos_public to anon, authenticated;

/* ---------- Показы и нажатия ---------- */
create or replace function public.promo_event(p_promo uuid, p_kind text)
returns void language sql security definer set search_path = public as $$
  update public.promos set
    views  = views  + case when p_kind = 'view'  then 1 else 0 end,
    clicks = clicks + case when p_kind = 'click' then 1 else 0 end
  where id = p_promo and not paused;
$$;
revoke all on function public.promo_event(uuid, text) from public;
grant execute on function public.promo_event(uuid, text) to anon, authenticated;

/* ---------- Имя гостя для официанта: «Ренат Б.» ---------- */
create or replace function public.short_name(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(btrim(
           split_part(btrim(full_name), ' ', 1) ||
           case when split_part(btrim(full_name), ' ', 2) <> '' then ' ' || left(split_part(btrim(full_name), ' ', 2), 1) || '.' else '' end
         ), ''), 'Гость')
  from public.profiles where id = p_user;
$$;
revoke all on function public.short_name(uuid) from public, anon, authenticated;

/* ---------- Взять купон ---------- */
create or replace function public.coupon_take(p_promo uuid)
returns table (token text, code text, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  p public.promos;
  c public.coupons;
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea;
  k text;
  i int;
begin
  if me is null then raise exception 'Войдите, чтобы получить купон'; end if;
  if not public.is_active() then raise exception 'Аккаунт заблокирован'; end if;
  perform pg_advisory_xact_lock(hashtext(p_promo::text));
  select * into p from public.promos where id = p_promo;
  if not found then raise exception 'Акция не найдена'; end if;
  -- уже есть действующий — отдаём его же (повторное нажатие)
  select * into c from public.coupons x
    where x.promo_id = p_promo and x.user_id = me and x.status = 'issued' and x.expires_at > now()
    order by x.created_at desc limit 1;
  if found then
    return query select c.token, c.code, c.expires_at;
    return;
  end if;
  if not public.promo_live(p) then raise exception 'Акция закончилась'; end if;
  if (select count(*) from public.coupons x where x.promo_id = p_promo and x.user_id = me) >= p.per_user then
    raise exception 'Вы уже брали купон по этой акции';
  end if;
  -- короткий код: 8 знаков без похожих букв и цифр (0/O, 1/I/L)
  loop
    b := extensions.gen_random_bytes(8);
    k := '';
    for i in 0..7 loop k := k || substr(abc, (get_byte(b, i) % 31) + 1, 1); end loop;
    exit when not exists (select 1 from public.coupons x where x.code = k);
  end loop;
  insert into public.coupons (promo_id, user_id, token, code, expires_at)
  values (p_promo, me, encode(extensions.gen_random_bytes(16), 'hex'), k,
          least(now() + make_interval(days => p.coupon_days), ((p.ends + 1)::timestamp at time zone 'Asia/Bishkek')))
  returning * into c;
  return query select c.token, c.code, c.expires_at;
end $$;
revoke all on function public.coupon_take(uuid) from public, anon;
grant execute on function public.coupon_take(uuid) to authenticated;

/* ---------- Мои купоны ---------- */
create or replace function public.my_coupons()
returns table (id uuid, token text, code text, status text, created_at timestamptz, expires_at timestamptz, redeemed_at timestamptz,
               partner text, offer text, terms text, days smallint[], hour_from smallint, hour_to smallint, point text, guest text)
language sql stable security definer set search_path = public as $$
  select c.id, c.token, c.code,
         case when c.status = 'issued' and c.expires_at <= now() then 'expired' else c.status end,
         c.created_at, c.expires_at, c.redeemed_at,
         pa.name, p.offer, p.terms, p.days, p.hour_from, p.hour_to, pt.name, public.short_name(c.user_id)
  from public.coupons c
  join public.promos p on p.id = c.promo_id
  join public.partners pa on pa.id = p.partner_id
  left join public.partner_points pt on pt.id = c.point_id
  where c.user_id = auth.uid()
  order by c.created_at desc
  limit 200;
$$;
revoke all on function public.my_coupons() from public, anon;
grant execute on function public.my_coupons() to authenticated;

/* ---------- Страница купона для официанта (по QR) ---------- */
create or replace function public.coupon_info(p_token text)
returns table (status text, partner text, offer text, terms text, expires_at timestamptz, redeemed_at timestamptz, point text, guest text,
               days smallint[], hour_from smallint, hour_to smallint)
language sql stable security definer set search_path = public as $$
  select case when c.status = 'issued' and c.expires_at <= now() then 'expired' else c.status end,
         pa.name, p.offer, p.terms, c.expires_at, c.redeemed_at, pt.name, public.short_name(c.user_id),
         p.days, p.hour_from, p.hour_to
  from public.coupons c
  join public.promos p on p.id = c.promo_id
  join public.partners pa on pa.id = p.partner_id
  left join public.partner_points pt on pt.id = c.point_id
  where c.token = lower(btrim(p_token));
$$;
revoke all on function public.coupon_info(text) from public;
grant execute on function public.coupon_info(text) to anon, authenticated;

/* ---------- Погасить ---------- */
-- p_key — токен из QR или короткий код (UP-XXXX-XXXX). Ответ: status =
-- ok | used | expired | off_hours | wrong_pin | locked | not_found | blocked, плюс подробности.
create or replace function public.coupon_redeem(p_key text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  k text := upper(regexp_replace(coalesce(p_key, ''), '[^A-Za-z0-9]', '', 'g'));
  c public.coupons;
  p public.promos;
  pa public.partners;
  pt public.partner_points;
  loc timestamp := now() at time zone 'Asia/Bishkek';
  m0 timestamptz := date_trunc('month', now() at time zone 'Asia/Bishkek') at time zone 'Asia/Bishkek';
  pts integer := 0;
begin
  if length(k) = 32 then
    select * into c from public.coupons where token = lower(k) for update;
  else
    if left(k, 2) = 'UP' and length(k) = 10 then k := substr(k, 3); end if;
    select * into c from public.coupons where code = k for update;
  end if;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  select * into p from public.promos where id = c.promo_id;
  select * into pa from public.partners where id = p.partner_id for update;

  if pa.locked_until > now() then
    return jsonb_build_object('status', 'locked', 'minutes', ceil(extract(epoch from pa.locked_until - now()) / 60));
  end if;
  select * into pt from public.partner_points
    where partner_id = pa.id and pin_hash is not null and pin_hash = extensions.crypt(coalesce(p_pin, ''), pin_hash)
    limit 1;
  if not found then
    if pa.fail_since is null or pa.fail_since < now() - interval '15 minutes' then
      pa.fails := 0; pa.fail_since := now();
    end if;
    pa.fails := pa.fails + 1;
    if pa.fails >= 5 then
      update public.partners set fails = 0, fail_since = null, locked_until = now() + interval '15 minutes' where id = pa.id;
      return jsonb_build_object('status', 'locked', 'minutes', 15);
    end if;
    update public.partners set fails = pa.fails, fail_since = pa.fail_since where id = pa.id;
    return jsonb_build_object('status', 'wrong_pin', 'tries_left', 5 - pa.fails);
  end if;
  update public.partners set fails = 0, fail_since = null where id = pa.id;

  if c.status = 'redeemed' then
    return jsonb_build_object('status', 'used', 'redeemed_at', c.redeemed_at,
                              'point', (select name from public.partner_points where id = c.point_id));
  end if;
  if c.expires_at <= now() then
    return jsonb_build_object('status', 'expired', 'expires_at', c.expires_at);
  end if;
  if exists (select 1 from public.profiles where id = c.user_id and blocked) then
    return jsonb_build_object('status', 'blocked');
  end if;
  if not (extract(isodow from loc)::smallint = any (p.days))
     or (p.hour_from is not null and (extract(hour from loc) < p.hour_from or extract(hour from loc) >= p.hour_to)) then
    return jsonb_build_object('status', 'off_hours', 'days', p.days, 'hour_from', p.hour_from, 'hour_to', p.hour_to);
  end if;

  update public.coupons set status = 'redeemed', redeemed_at = now(), point_id = pt.id
    where id = c.id and status = 'issued';
  -- баллы гостю — по минимуму: 3 за купон, не больше трёх раз в месяц
  if (select count(*) from public.bonus_ledger where user_id = c.user_id and kind = 'coupon' and created_at >= m0) < 3 then
    pts := public.bonus_award(c.user_id, 'coupon', c.id::text, 3, 'Купон погашен: ' || pa.name, false);
  end if;
  return jsonb_build_object('status', 'ok', 'offer', p.offer, 'partner', pa.name, 'point', pt.name,
                            'guest', public.short_name(c.user_id), 'redeemed_at', now(), 'points', pts);
end $$;
revoke all on function public.coupon_redeem(text, text) from public;
grant execute on function public.coupon_redeem(text, text) to anon, authenticated;

/* ---------- Новый ПИН точки (администратор; показывается один раз) ---------- */
create or replace function public.point_new_pin(p_point uuid)
returns text language plpgsql security definer set search_path = public as $$
declare pin text;
begin
  if not public.is_admin() then raise exception 'Только администратор'; end if;
  pin := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  update public.partner_points set pin_hash = extensions.crypt(pin, extensions.gen_salt('bf', 8)) where id = p_point;
  if not found then raise exception 'Точка не найдена'; end if;
  return pin;
end $$;
revoke all on function public.point_new_pin(uuid) from public, anon;
grant execute on function public.point_new_pin(uuid) to authenticated;

/* ---------- Баллы за купон: новый вид начисления ---------- */
alter table public.bonus_ledger drop constraint if exists bonus_ledger_kind_check;
alter table public.bonus_ledger add constraint bonus_ledger_kind_check
  check (kind in ('profile', 'listing', 'photos', 'review', 'trip', 'friend', 'gift', 'admin', 'revoke', 'expire', 'spend', 'coupon'));
