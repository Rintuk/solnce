-- Просмотры: посетитель без входа не видит таблицу объявлений, поэтому проверка «опубликовано»
-- в правиле всегда отказывала. Проверяем через функцию с правами владельца.
create or replace function public.listing_is_published(lid text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.listings where id = lid and status = 'published');
$$;
grant execute on function public.listing_is_published(text) to anon, authenticated;

drop policy if exists "views: anyone adds" on public.listing_views;
create policy "views: anyone adds" on public.listing_views
  for insert to anon, authenticated
  with check (viewed_at > now() - interval '1 minute' and public.listing_is_published(listing_id));
