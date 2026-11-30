-- 016: профиль — своё фото (аватар), телефон и «о себе», удаление аккаунта

/* ---------- Аватары: публичное чтение, загрузка только в свою папку avatars/<user_id>/... ---------- */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "avatars: owner uploads" on storage.objects;
create policy "avatars: owner uploads" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: owner updates" on storage.objects;
create policy "avatars: owner updates" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: owner deletes" on storage.objects;
create policy "avatars: owner deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

/* ---------- Поля профиля ---------- */
alter table public.profiles add column if not exists phone text check (phone is null or phone ~ '^\+?[0-9 ()-]{6,20}$');
alter table public.profiles add column if not exists about text check (about is null or char_length(about) <= 500);
grant update (phone, about, avatar_url) on public.profiles to authenticated;

-- аватар — только своё фото из хранилища или ссылка от Google/Telegram (https)
alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check
  check (avatar_url is null or (avatar_url ~ '^https://' and char_length(avatar_url) <= 500)) not valid;

/* ---------- Удалить свой аккаунт ---------- */
-- Удаляет пользователя целиком: профиль, объявления, брони, сообщения, радары, уведомления (каскадом).
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Нужно войти'; end if;
  if public.is_admin() then raise exception 'Аккаунт администратора удаляется вручную'; end if;
  delete from auth.users where id = me;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
