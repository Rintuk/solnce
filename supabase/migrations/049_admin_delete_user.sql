-- 049: администратор удаляет пользователя навсегда (раздел «Люди» в админке).
-- Удаление из auth.users уносит каскадом профиль, объявления, брони, чаты, радары,
-- уведомления, баллы, купоны, обращения; в отзывах и заявках на рекламу автор становится пустым.

/* ---------- Удалить пользователя ---------- */
-- Себя — нельзя (для этого «Удалить аккаунт» в профиле), администратора — сначала снять права.
create or replace function public.admin_delete_user(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Только для администратора'; end if;
  if p_user is null then raise exception 'Не указан пользователь'; end if;
  if p_user = auth.uid() then raise exception 'Себя удалить здесь нельзя'; end if;
  if exists (select 1 from public.profiles where id = p_user and role = 'admin') then
    raise exception 'Сначала снимите права администратора';
  end if;
  delete from auth.users where id = p_user;
  if not found then raise exception 'Пользователь не найден'; end if;
end $$;
revoke all on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;

/* ---------- Фото удаляемого: администратор видит и стирает ---------- */
-- Перед удалением админка убирает аватар и фото объявлений человека из хранилища.
drop policy if exists "user files: admin reads" on storage.objects;
create policy "user files: admin reads" on storage.objects
  for select to authenticated
  using (bucket_id in ('avatars', 'listing-photos') and public.is_admin());

drop policy if exists "user files: admin deletes" on storage.objects;
create policy "user files: admin deletes" on storage.objects
  for delete to authenticated
  using (bucket_id in ('avatars', 'listing-photos') and public.is_admin());
