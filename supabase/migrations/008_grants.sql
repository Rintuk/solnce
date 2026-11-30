-- Права доступа к таблицам для сайта (Data API). Строки по-прежнему защищает RLS:
-- без подходящей политики никто ничего не увидит и не изменит. Запускать после 001–007.

grant usage on schema public to anon, authenticated;

-- Гости без входа: только витрины и счётчик просмотров
grant select on public.listings_public, public.ads_public to anon;
grant insert on public.listing_views to anon;

-- Вошедшие пользователи
grant select, insert, update on public.listings to authenticated;
grant select on public.profiles, public.public_profiles, public.listings_public, public.ads_public to authenticated;
grant update (full_name, avatar_url, role, currency, onboarded, travel_style, blocked) on public.profiles to authenticated;
grant select, insert, update on public.bookings to authenticated;
grant select, insert on public.messages to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select, insert on public.listing_views to authenticated;
grant select, insert, update on public.reports to authenticated;
grant select, insert, update, delete on public.ads to authenticated;

-- Удаления объявлений нет — только «мягкое» (status = 'deleted')
revoke delete on public.listings from anon, authenticated;

grant execute on function public.listing_address(text) to authenticated;
