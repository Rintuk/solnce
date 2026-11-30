-- 017: хозяин удаляет своё объявление (черновик или любое другое) по-настоящему.
-- Раньше удаление на сайте только скрывало объявление в браузере: в базе не было ни права DELETE, ни политики.
-- Брони по объявлению остаются у гостя (listing_id станет пустым), переписка и предложения удаляются каскадом.
grant delete on public.listings to authenticated;

drop policy if exists "listings: owner deletes" on public.listings;
create policy "listings: owner deletes" on public.listings
  for delete using (owner_id = auth.uid() and public.is_active());
