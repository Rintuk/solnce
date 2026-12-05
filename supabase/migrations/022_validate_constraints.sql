-- 022: проверки фото объявлений и ссылки на аватар — теперь и для старых записей (раньше были NOT VALID и проверяли только новые)
alter table public.listings validate constraint listings_images_own;
alter table public.profiles validate constraint profiles_avatar_url_check;
