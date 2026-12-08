-- 023: бонусные баллы — ЭТАП 1 (основа), ТЕСТОВЫЙ РЕЖИМ.
-- План — docs/ROADMAP.md, раздел 2. Пока система выключена (bonus_config.enabled = false):
-- баллы видят и получают только тестеры — их отмечает администратор (profiles.bonus_tester).
-- Тратить баллы пока не на что (этап 2), оплаты нет (после оформления ИП).
--
-- Устройство: журнал bonus_ledger. Каждое начисление — «пачка» со сроком 6 месяцев и остатком (remaining);
-- списания забирают из самых старых пачек; сгорание раз в сутки обнуляет просроченные остатки.
-- Баланс = сумма остатков непросроченных пачек.

/* ---------- Кто участвует ---------- */
alter table public.profiles add column if not exists bonus_tester boolean not null default false;
comment on column public.profiles.bonus_tester is 'Тестирует бонусную систему (ставит только администратор)';
grant update (bonus_tester) on public.profiles to authenticated;

create or replace function public.profiles_bonus_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.bonus_tester is distinct from old.bonus_tester and not (public.is_service() or public.is_admin()) then
    raise exception 'Тестеров бонусов отмечает только администратор';
  end if;
  return new;
end $$;
drop trigger if exists profiles_bonus_guard on public.profiles;
create trigger profiles_bonus_guard before update on public.profiles
  for each row execute function public.profiles_bonus_guard();

-- Общий выключатель: true — бонусы у всех (после запуска). Сейчас false.
create table if not exists public.bonus_config (
  id         smallint primary key default 1 check (id = 1),
  enabled    boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.bonus_config (id) values (1) on conflict do nothing;
alter table public.bonus_config enable row level security;
drop policy if exists "bonus_config: admin" on public.bonus_config;
create policy "bonus_config: admin" on public.bonus_config for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.bonus_on(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select enabled from public.bonus_config where id = 1), false)
      or coalesce((select bonus_tester and not blocked from public.profiles where id = p_user), false);
$$;
revoke all on function public.bonus_on(uuid) from public, anon, authenticated;

/* ---------- Журнал ---------- */
create table if not exists public.bonus_ledger (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  amount     integer not null check (amount <> 0),
  kind       text not null check (kind in ('profile', 'listing', 'photos', 'review', 'trip', 'friend', 'gift', 'admin', 'revoke', 'expire', 'spend')),
  ref        text,                                   -- ключ от повторов (id объявления, отзыва, брони…)
  note       text not null default '' check (char_length(note) <= 200),
  expires_at timestamptz,                            -- у начислений: когда сгорит
  remaining  integer check (remaining >= 0),         -- у начислений: сколько ещё не потрачено и не сгорело
  gift       boolean not null default false,         -- показать «подарок на шариках»
  seen       boolean not null default false,         -- пользователь уже видел подарок / плашку «+N»
  created_at timestamptz not null default now(),
  check ((amount > 0) = (remaining is not null))
);
create unique index if not exists bonus_ledger_once on public.bonus_ledger (user_id, kind, ref) where ref is not null;
create index if not exists bonus_ledger_user_idx on public.bonus_ledger (user_id, created_at desc);
create index if not exists bonus_ledger_lots_idx on public.bonus_ledger (user_id, expires_at) where remaining > 0;

alter table public.bonus_ledger enable row level security;
drop policy if exists "bonus_ledger: own" on public.bonus_ledger;
create policy "bonus_ledger: own" on public.bonus_ledger for select using (user_id = auth.uid() or public.is_admin());
-- писать в журнал может только база (функции ниже)
revoke insert, update, delete on public.bonus_ledger from authenticated, anon;

/* ---------- Начислить ---------- */
-- Регулярные (отзыв, поездка, друг) — вместе не больше 100 в календарный месяц (по Бишкеку); отзывов — до 3 в месяц.
create or replace function public.bonus_award(p_user uuid, p_kind text, p_ref text, p_amount integer, p_note text, p_gift boolean default false)
returns integer language plpgsql security definer set search_path = public as $$
declare
  got integer := p_amount;
  m0 timestamptz := date_trunc('month', now() at time zone 'Asia/Bishkek') at time zone 'Asia/Bishkek';
  used integer;
begin
  if p_user is null or p_amount <= 0 or not public.bonus_on(p_user) then return 0; end if;
  if p_ref is not null and exists (select 1 from public.bonus_ledger where user_id = p_user and kind = p_kind and ref = p_ref) then return 0; end if;
  if p_kind in ('review', 'trip', 'friend') then
    if p_kind = 'review' and (select count(*) from public.bonus_ledger where user_id = p_user and kind = 'review' and created_at >= m0) >= 3 then
      return 0;
    end if;
    select coalesce(sum(amount), 0) into used from public.bonus_ledger
      where user_id = p_user and kind in ('review', 'trip', 'friend') and created_at >= m0;
    got := least(got, 100 - used);
    if got <= 0 then return 0; end if;
  end if;
  insert into public.bonus_ledger (user_id, amount, kind, ref, note, expires_at, remaining, gift)
  values (p_user, got, p_kind, p_ref, left(coalesce(p_note, ''), 200), now() + interval '6 months', got, p_gift)
  on conflict do nothing;
  return got;
end $$;
revoke all on function public.bonus_award(uuid, text, text, integer, text, boolean) from public, anon, authenticated;

/* ---------- Списать (из самых старых пачек) ---------- */
-- Возвращает, сколько реально списано (не больше баланса).
create or replace function public.bonus_take(p_user uuid, p_amount integer, p_kind text, p_ref text, p_note text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  need integer := p_amount;
  lot record;
  part integer;
begin
  if p_amount <= 0 then return 0; end if;
  if p_ref is not null and exists (select 1 from public.bonus_ledger where user_id = p_user and kind = p_kind and ref = p_ref) then return 0; end if;
  for lot in
    select id, remaining from public.bonus_ledger
    where user_id = p_user and remaining > 0 and expires_at > now()
    order by expires_at, id
    for update
  loop
    exit when need <= 0;
    part := least(need, lot.remaining);
    update public.bonus_ledger set remaining = remaining - part where id = lot.id;
    need := need - part;
  end loop;
  if p_amount - need > 0 then
    insert into public.bonus_ledger (user_id, amount, kind, ref, note, seen)
    values (p_user, -(p_amount - need), p_kind, p_ref, left(coalesce(p_note, ''), 200), true);
  end if;
  return p_amount - need;
end $$;
revoke all on function public.bonus_take(uuid, integer, text, text, text) from public, anon, authenticated;

/* ---------- Сгорание (раз в сутки) ---------- */
create or replace function public.bonus_expire()
returns integer language plpgsql security definer set search_path = public as $$
declare lot record; n integer := 0;
begin
  for lot in select id, user_id, remaining from public.bonus_ledger where remaining > 0 and expires_at <= now() for update loop
    update public.bonus_ledger set remaining = 0 where id = lot.id;
    insert into public.bonus_ledger (user_id, amount, kind, ref, note, seen)
    values (lot.user_id, -lot.remaining, 'expire', 'lot:' || lot.id, 'Сгорели баллы, начисленные полгода назад', true);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.bonus_expire() from public, anon, authenticated;

do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'solnce-bonus-expire';
  perform cron.schedule('solnce-bonus-expire', '15 0 * * *', 'select public.bonus_expire()');
exception when others then raise notice 'pg_cron: %', sqlerrm;
end $$;

/* ---------- Правила начислений ---------- */
-- Профиль заполнен полностью: имя, фото, телефон, «о себе» — 30 баллов один раз.
-- (Подтверждения телефона по СМС пока нет — до запуска добавить, план: раздел 2.)
create or replace function public.bonus_check_profile(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.profiles p where p.id = p_user
             and char_length(trim(p.full_name)) >= 2 and p.avatar_url is not null
             and coalesce(trim(p.phone), '') <> '' and char_length(trim(coalesce(p.about, ''))) >= 10) then
    perform public.bonus_award(p_user, 'profile', 'once', 30, 'Профиль заполнен полностью', true);
  end if;
end $$;

-- Объявление опубликовано — 50 за первый объект; 10+ фото — ещё 20 (один раз).
create or replace function public.bonus_check_listings(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l record;
begin
  if not exists (select 1 from public.bonus_ledger where user_id = p_user and kind = 'listing') then
    select id, title into l from public.listings where owner_id = p_user and status = 'published' order by created_at, id limit 1;
    if l.id is not null then
      perform public.bonus_award(p_user, 'listing', l.id, 50, 'Первое объявление опубликовано: ' || coalesce(nullif(l.title, ''), 'без названия'), true);
    end if;
  end if;
  if not exists (select 1 from public.bonus_ledger where user_id = p_user and kind = 'photos') then
    select id, title into l from public.listings where owner_id = p_user and status = 'published' and coalesce(array_length(images, 1), 0) >= 10 order by created_at, id limit 1;
    if l.id is not null then
      perform public.bonus_award(p_user, 'photos', l.id, 20, '10 и больше фото в объявлении', true);
    end if;
  end if;
end $$;

revoke all on function public.bonus_check_profile(uuid), public.bonus_check_listings(uuid) from public, anon, authenticated;

create or replace function public.bonus_on_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.bonus_on(new.id) then
    perform public.bonus_check_profile(new.id);
    -- только что отмечен тестером — сразу проверим и объявления
    if new.bonus_tester and not coalesce(old.bonus_tester, false) then perform public.bonus_check_listings(new.id); end if;
  end if;
  return null;
end $$;
drop trigger if exists bonus_on_profile on public.profiles;
create trigger bonus_on_profile after update on public.profiles
  for each row execute function public.bonus_on_profile();

create or replace function public.bonus_on_listing()
returns trigger language plpgsql security definer set search_path = public as $$
declare got record;
begin
  if new.status = 'published' then
    perform public.bonus_check_listings(new.owner_id);
  elsif new.status in ('deleted', 'blocked') and old.status is distinct from new.status then
    -- объявление, за которое начислили, удалено или заблокировано — баллы забираем
    for got in select kind, amount from public.bonus_ledger where user_id = new.owner_id and kind in ('listing', 'photos') and ref = new.id loop
      perform public.bonus_take(new.owner_id, got.amount, 'revoke', got.kind || ':' || new.id, 'Объявление снято — баллы за него списаны');
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists bonus_on_listing on public.listings;
create trigger bonus_on_listing after insert or update of status, images on public.listings
  for each row execute function public.bonus_on_listing();

-- Отзыв с текстом (от 20 знаков) — 10 баллов, до 3 в месяц.
create or replace function public.bonus_on_review()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.author_id is not null and char_length(trim(new.text)) >= 20 then
    perform public.bonus_award(new.author_id, 'review', new.id::text, 10, 'Отзыв с текстом', false);
  end if;
  return null;
end $$;
drop trigger if exists bonus_on_review on public.reviews;
create trigger bonus_on_review after insert on public.reviews
  for each row execute function public.bonus_on_review();

-- Поездка состоялась — по 10 гостю и хозяину; с одним и тем же человеком — не чаще раза в 30 дней.
create or replace function public.bonus_on_booking()
returns trigger language plpgsql security definer set search_path = public as $$
declare who uuid; peer uuid;
begin
  if new.status = 'completed' and old.status is distinct from 'completed' and new.host_id is not null then
    foreach who in array array[new.guest_id, new.host_id] loop
      peer := case when who = new.guest_id then new.host_id else new.guest_id end;
      if not exists (
        select 1 from public.bonus_ledger x join public.bookings b on b.id::text = x.ref
        where x.user_id = who and x.kind = 'trip' and x.created_at > now() - interval '30 days'
          and (b.guest_id = peer or b.host_id = peer)
      ) then
        perform public.bonus_award(who, 'trip', new.id::text, 10, 'Поездка состоялась', false);
      end if;
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists bonus_on_booking on public.bookings;
create trigger bonus_on_booking after update of status on public.bookings
  for each row execute function public.bonus_on_booking();

revoke all on function public.bonus_on_profile(), public.bonus_on_listing(), public.bonus_on_review(), public.bonus_on_booking() from public, anon, authenticated;

/* ---------- Для приложения ---------- */
-- Мои баллы: участвую ли, баланс, что скоро сгорит, история, новые подарки.
create or replace function public.my_bonus()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.bonus_on(me) then return jsonb_build_object('on', false); end if;
  return jsonb_build_object(
    'on', true,
    'test', not coalesce((select enabled from public.bonus_config where id = 1), false),
    'balance', coalesce((select sum(remaining) from public.bonus_ledger where user_id = me and remaining > 0 and expires_at > now()), 0),
    'expiring', coalesce((select jsonb_agg(jsonb_build_object('amount', remaining, 'expires_at', expires_at) order by expires_at)
                          from public.bonus_ledger where user_id = me and remaining > 0 and expires_at > now() and expires_at < now() + interval '30 days'), '[]'::jsonb),
    'month_regular', coalesce((select sum(amount) from public.bonus_ledger where user_id = me and kind in ('review', 'trip', 'friend')
                               and created_at >= date_trunc('month', now() at time zone 'Asia/Bishkek') at time zone 'Asia/Bishkek'), 0),
    'history', coalesce((select jsonb_agg(h order by h.created_at desc) from (
                 select id, amount, kind, note, expires_at, remaining, created_at from public.bonus_ledger
                 where user_id = me order by created_at desc, id desc limit 100) h), '[]'::jsonb),
    'unseen', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'amount', amount, 'kind', kind, 'note', note, 'gift', gift) order by id)
                        from public.bonus_ledger where user_id = me and not seen and amount > 0), '[]'::jsonb)
  );
end $$;
revoke all on function public.my_bonus() from public, anon;
grant execute on function public.my_bonus() to authenticated;

create or replace function public.bonus_seen(p_ids bigint[])
returns void language sql security definer set search_path = public as $$
  update public.bonus_ledger set seen = true where user_id = auth.uid() and id = any(p_ids);
$$;
revoke all on function public.bonus_seen(bigint[]) from public, anon;
grant execute on function public.bonus_seen(bigint[]) to authenticated;

-- Администратор: начислить (с подарком на шариках или без) или списать баллы тестеру.
create or replace function public.admin_bonus_adjust(p_user uuid, p_amount integer, p_note text, p_gift boolean default true)
returns integer language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Только для администратора'; end if;
  if not public.bonus_on(p_user) then raise exception 'Этот человек не участвует в бонусах (не тестер)'; end if;
  if p_amount = 0 or abs(p_amount) > 10000 then raise exception 'Количество — от 1 до 10 000'; end if;
  if char_length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Напишите, за что'; end if;
  if p_amount > 0 then
    insert into public.bonus_ledger (user_id, amount, kind, note, expires_at, remaining, gift)
    values (p_user, p_amount, case when p_gift then 'gift' else 'admin' end, left(trim(p_note), 200), now() + interval '6 months', p_amount, p_gift);
    return p_amount;
  end if;
  return -public.bonus_take(p_user, -p_amount, 'admin', null, trim(p_note));
end $$;
revoke all on function public.admin_bonus_adjust(uuid, integer, text, boolean) from public, anon;
grant execute on function public.admin_bonus_adjust(uuid, integer, text, boolean) to authenticated;

-- Балансы для админки
create or replace function public.admin_bonus_balances()
returns table (user_id uuid, balance integer) language sql stable security definer set search_path = public as $$
  select l.user_id, sum(l.remaining)::integer from public.bonus_ledger l
  where public.is_admin() and l.remaining > 0 and l.expires_at > now()
  group by l.user_id;
$$;
revoke all on function public.admin_bonus_balances() from public, anon;
grant execute on function public.admin_bonus_balances() to authenticated;
