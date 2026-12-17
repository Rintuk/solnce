-- Uplace — обязательное подтверждение номера телефона через Telegram (защита от мошенников)
--
-- Как работает:
--   1. Сайт вызывает phone_verify_start() → одноразовый ключ (живёт 30 минут).
--   2. Человек открывает бота по ссылке t.me/<бот>?start=v_<ключ> и нажимает «Поделиться номером».
--      Telegram сам передаёт номер, привязанный к аккаунту, — подделать его нельзя.
--   3. Edge Function telegram-bot (ключ service_role) записывает номер в профиль и ставит phone_verified_at.
--
-- Без подтверждённого номера база не даёт: написать сообщение, отправить запрос брони, опубликовать объявление.
-- Смотреть и искать жильё можно без номера. Один номер — один аккаунт.
-- Уже опубликованные объявления не снимаются; правило действует на новые публикации.
--
-- Запускать: Supabase → SQL Editor → вставить файл целиком → Run.

-- ---------- Профиль: когда подтверждён номер ----------
alter table public.profiles add column if not exists phone_verified_at timestamptz;
comment on column public.profiles.phone_verified_at is 'Когда номер подтверждён через Telegram. Ставит только сервер (функция telegram-bot)';

-- Ручной ввод номера больше не принимаем: номер в профиле — только подтверждённый.
-- Неподтверждённые номера, введённые раньше вручную, убираем — их никто не проверял.
revoke update (phone) on public.profiles from authenticated;
update public.profiles set phone = null where phone_verified_at is null and phone is not null;

-- один номер — один аккаунт
create unique index if not exists profiles_phone_verified_uniq
  on public.profiles (phone) where phone_verified_at is not null;

-- ---------- Ключи для бота ----------
create table if not exists public.phone_verifications (
  token      text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  -- Telegram-чат, в котором открыли ссылку (ставит бот)
  chat_id    bigint,
  created_at timestamptz not null default now()
);
create index if not exists phone_verifications_user_idx on public.phone_verifications (user_id);
create index if not exists phone_verifications_chat_idx on public.phone_verifications (chat_id);
comment on table public.phone_verifications is 'Одноразовые ключи подтверждения номера через Telegram. Доступ — только сервер';
-- политик нет: читать и менять может только service_role (Edge Function)
alter table public.phone_verifications enable row level security;

-- Выдать ключ текущему пользователю (старые ключи этого пользователя удаляются)
create or replace function public.phone_verify_start()
returns text language plpgsql security definer set search_path = public, extensions as $$
declare t text;
begin
  if auth.uid() is null then raise exception 'Нужно войти'; end if;
  delete from public.phone_verifications where user_id = auth.uid() or created_at < now() - interval '1 day';
  t := encode(extensions.gen_random_bytes(12), 'hex');
  insert into public.phone_verifications (token, user_id) values (t, auth.uid());
  return t;
end $$;
revoke all on function public.phone_verify_start() from public;
grant execute on function public.phone_verify_start() to authenticated;

-- ---------- Проверка ----------
create or replace function public.phone_verified(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select phone_verified_at is not null from public.profiles where id = uid), false);
$$;
revoke all on function public.phone_verified(uuid) from public;
grant execute on function public.phone_verified(uuid) to authenticated;

-- Сообщения и запросы брони — только с подтверждённым номером
create or replace function public.require_verified_phone()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() or public.is_admin() then return new; end if;
  if not public.phone_verified(auth.uid()) then
    raise exception 'PHONE_NOT_VERIFIED: Подтвердите номер телефона в профиле';
  end if;
  return new;
end $$;

drop trigger if exists messages_phone_guard on public.messages;
create trigger messages_phone_guard before insert on public.messages
  for each row execute function public.require_verified_phone();

drop trigger if exists bookings_phone_guard on public.bookings;
create trigger bookings_phone_guard before insert on public.bookings
  for each row execute function public.require_verified_phone();

-- Публикация объявления — только хозяину с подтверждённым номером
create or replace function public.listings_phone_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() or public.is_admin() then return new; end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published')
     and not public.phone_verified(new.owner_id) then
    raise exception 'PHONE_NOT_VERIFIED: Подтвердите номер телефона, чтобы опубликовать объявление';
  end if;
  return new;
end $$;

drop trigger if exists listings_phone_guard on public.listings;
create trigger listings_phone_guard before insert or update on public.listings
  for each row execute function public.listings_phone_guard();
