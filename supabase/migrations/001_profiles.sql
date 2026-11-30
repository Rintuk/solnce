-- «Солнце и Море» — профили пользователей и вход без пароля
-- Способы входа: Google (OAuth), Telegram (Login Widget, проверка на сервере сайта), код на почту (OTP).
-- Запускать в Supabase: SQL Editor → вставить файл целиком → Run (или `supabase db push`).

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  email text,
  telegram_id bigint unique,
  telegram_username text,
  auth_provider text not null default 'email' check (auth_provider in ('google', 'telegram', 'email')),
  -- кем пользователь пришёл: ищет жильё или сдаёт (переключается в профиле)
  role text not null default 'guest' check (role in ('guest', 'host')),
  currency text not null default 'KGS' check (currency in ('KGS', 'USD')),
  -- регистрация завершена: указаны имя и роль на экране «Добро пожаловать»
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Профиль пользователя: создаётся автоматически при первом входе';
comment on column public.profiles.telegram_id is 'ID пользователя Telegram (вход через Telegram, почты у таких аккаунтов нет)';

-- ---------- Права: каждый видит и меняет только свой профиль ----------
alter table public.profiles enable row level security;

drop policy if exists "Свой профиль: чтение" on public.profiles;
create policy "Свой профиль: чтение" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "Свой профиль: изменение" on public.profiles;
create policy "Свой профиль: изменение" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Служебные поля пользователь менять не может (их ставит только сервер)
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, role, currency, onboarded) on public.profiles to authenticated;

-- ---------- updated_at ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------- Профиль создаётся сам при регистрации ----------
-- Данные берутся из метаданных: Google кладёт full_name/avatar_url,
-- сервер сайта при входе через Telegram кладёт telegram_id/telegram_username/provider.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  app jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
  provider text;
begin
  provider := coalesce(
    meta ->> 'provider',
    case when app ->> 'provider' = 'google' then 'google' else 'email' end
  );
  if provider not in ('google', 'telegram', 'email') then provider := 'email'; end if;

  insert into public.profiles (id, full_name, avatar_url, email, telegram_id, telegram_username, auth_provider)
  values (
    new.id,
    coalesce(meta ->> 'full_name', meta ->> 'name', ''),
    coalesce(meta ->> 'avatar_url', meta ->> 'picture'),
    case when provider = 'telegram' then null else new.email end,
    nullif(meta ->> 'telegram_id', '')::bigint,
    meta ->> 'telegram_username',
    provider
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
