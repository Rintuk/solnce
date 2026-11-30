-- Усиление защиты по итогам проверки безопасности. Запускать после 001–005. Повторный запуск безопасен.

-- ---------- Служебные проверки ----------
-- Запрос от сервера (SQL Editor, service_role, триггеры без пользователя): auth.uid() пуст
create or replace function public.is_service()
returns boolean language sql stable as $$
  select auth.uid() is null or coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role';
$$;

-- Активный (не заблокированный) пользователь
create or replace function public.is_active()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and not blocked);
$$;
revoke all on function public.is_active() from public;
grant execute on function public.is_active() to authenticated;

-- ---------- Профили ----------
-- Назначить первого администратора из SQL Editor теперь можно (раньше триггер мешал);
-- сам себе пользователь роль admin и снятие блокировки по-прежнему не выдаст.
-- Роль гость ↔ хозяин пользователь меняет только незаблокированным.
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() or public.is_admin() then return new; end if;
  if new.role = 'admin' and old.role is distinct from 'admin' then
    raise exception 'Роль администратора назначается только администратором';
  end if;
  if new.blocked is distinct from old.blocked then
    raise exception 'Блокировку меняет только администратор';
  end if;
  if old.blocked and new.role is distinct from old.role then
    raise exception 'Аккаунт заблокирован';
  end if;
  return new;
end $$;

-- Данные Telegram при регистрации берём только у служебных аккаунтов входа через Telegram
-- (tg<id>@telegram.invalid создаёт сервер сайта) — иначе по почте можно было бы присвоить чужой telegram_id
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  app jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
  tg_id bigint := nullif(meta ->> 'telegram_id', '')::bigint;
  is_tg boolean;
  provider text;
begin
  is_tg := tg_id is not null and new.email = 'tg' || tg_id::text || '@telegram.invalid';
  provider := case
    when is_tg then 'telegram'
    when app ->> 'provider' = 'google' then 'google'
    else 'email'
  end;

  insert into public.profiles (id, full_name, avatar_url, email, telegram_id, telegram_username, auth_provider)
  values (
    new.id,
    coalesce(meta ->> 'full_name', meta ->> 'name', ''),
    coalesce(meta ->> 'avatar_url', meta ->> 'picture'),
    case when is_tg then null else new.email end,
    case when is_tg then tg_id end,
    case when is_tg then meta ->> 'telegram_username' end,
    provider
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- ---------- Объявления ----------
-- Заблокированный хозяин не создаёт и не меняет объявления
drop policy if exists "listings: host inserts own" on public.listings;
create policy "listings: host inserts own" on public.listings
  for insert with check (
    owner_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'host' and not p.blocked)
  );

drop policy if exists "listings: owner updates" on public.listings;
create policy "listings: owner updates" on public.listings
  for update using (owner_id = auth.uid() and public.is_active()) with check (owner_id = auth.uid());

-- Удаление — только «мягкое» (status = 'deleted'): иначе удаление стирало бы жалобы
-- и позволяло заново выложить снятое модератором объявление
drop policy if exists "listings: owner deletes" on public.listings;
alter table public.listings drop constraint if exists listings_status_check;
alter table public.listings add constraint listings_status_check check (status in ('draft', 'published', 'hidden', 'blocked', 'deleted'));

-- Новое объявление нельзя сразу создать снятым/с пометкой модератора;
-- удалённое (deleted) хозяин не воскрешает
create or replace function public.listings_insert_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() or public.is_admin() then return new; end if;
  if new.moderation is not null or new.status in ('blocked', 'deleted') then
    raise exception 'Недопустимый статус нового объявления';
  end if;
  return new;
end $$;
drop trigger if exists listings_insert_guard on public.listings;
create trigger listings_insert_guard before insert on public.listings
  for each row execute function public.listings_insert_guard();

create or replace function public.listings_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() or public.is_admin() then return new; end if;
  if old.status = 'deleted' then
    raise exception 'Объявление удалено';
  end if;
  if old.status = 'blocked' then
    if new.status not in ('blocked', 'deleted') then
      raise exception 'Объявление снято модератором — вернуть его в поиск может только модератор';
    end if;
    if (new.moderation - 'recheckRequested' - 'recheckAt') is distinct from (old.moderation - 'recheckRequested' - 'recheckAt') then
      raise exception 'Причину снятия меняет только модератор';
    end if;
  elsif new.status = 'blocked' or new.moderation is distinct from old.moderation then
    raise exception 'Снимать объявления может только модератор';
  end if;
  return new;
end $$;

-- Жалобы не исчезают вместе с объявлением
alter table public.reports drop constraint if exists reports_listing_id_fkey;
alter table public.reports alter column listing_id drop not null;
alter table public.reports add constraint reports_listing_id_fkey
  foreign key (listing_id) references public.listings (id) on delete set null;

-- Публичная витрина: без owner_id и с координатами, округлёнными до ~1 км (точное место — после брони)
drop view if exists public.listings_public;
create view public.listings_public as
  select l.id, l.type, l.scene, l.settlement, l.region, l.resort, l.area,
         round(l.lat::numeric, 2)::double precision as lat, round(l.lng::numeric, 2)::double precision as lng,
         l.beach_distance_m, l.images, l.title, l.description,
         l.guests_max, l.bedrooms, l.beds, l.baths, l.area_m2, l.amenities, l.experiences, l.experience_prices, l.custom_amenities, l.custom_experiences, l.rules, l.custom_rules, l.custom_fees,
         l.price_per_night, l.cleaning_fee, l.weekend_price, l.seasonal_prices, l.min_nights, l.free_cancellation, l.blocked_dates, l.created_at, l.updated_at
  from public.listings l
  join public.profiles pr on pr.id = l.owner_id
  where l.status = 'published' and not pr.blocked;
grant select on public.listings_public to anon, authenticated;

-- ---------- Фото ----------
-- Загружают только активные хозяева и только в свою папку
drop policy if exists "listing photos: owner uploads" on storage.objects;
create policy "listing photos: owner uploads" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'host' and not p.blocked)
  );

-- Фото объявления — только из папки владельца (нельзя подставить чужие файлы)
alter table public.listings drop constraint if exists listings_images_own;
create or replace function public.images_are_own(imgs text[], owner uuid)
returns boolean language sql immutable as $$
  select coalesce(bool_and(i like owner::text || '/%' or i like 'http%'), true) from unnest(imgs) i;
$$;
alter table public.listings add constraint listings_images_own check (public.images_are_own(images, owner_id)) not valid;

-- ---------- Реклама ----------
alter table public.ads drop constraint if exists ads_image_path;
alter table public.ads add constraint ads_image_path check (image is null or image ~ '^[A-Za-z0-9/_\.-]{1,200}$');
