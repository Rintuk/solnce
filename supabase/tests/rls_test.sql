-- Проверка прав доступа «Солнце и Море» на настоящей базе.
-- Создаёт тестовых пользователей (без паролей), выполняет запросы от их имени
-- (гость, хозяин, администратор, посетитель без входа), выводит итог и удаляет всё тестовое.
-- Запуск: Supabase → SQL Editor → вставить файл целиком → Run.

create table if not exists public._rls_test (n serial primary key, who text, test text, ok boolean, info text);
grant insert, select on public._rls_test to anon, authenticated;
grant usage, select on sequence public._rls_test_n_seq to anon, authenticated;
truncate public._rls_test restart identity;

do $$
declare
  g1 uuid := '00000000-0000-4000-8000-0000000000a1';
  g2 uuid := '00000000-0000-4000-8000-0000000000a2';
  h1 uuid := '00000000-0000-4000-8000-0000000000b1';
  h2 uuid := '00000000-0000-4000-8000-0000000000b2';
  ad uuid := '00000000-0000-4000-8000-0000000000c1';
  bid uuid;
  n int;
  t text;

  -- запись результата
  procedure_dummy int;
begin
  -- ---------- подготовка (служебно) ----------
  delete from auth.users where id in (g1, g2, h1, h2, ad);
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{"provider":"email"}', jsonb_build_object('full_name', u.name), now(), now(), now()
  from (values (g1, 'rls-g1@solnce.test', 'Гость Один'), (g2, 'rls-g2@solnce.test', 'Гость Два'), (h1, 'rls-h1@solnce.test', 'Хозяин Один'),
               (h2, 'rls-h2@solnce.test', 'Хозяин Два'), (ad, 'rls-ad@solnce.test', 'Админ Тест')) as u(id, email, name);
  update public.profiles set onboarded = true where id in (g1, g2, h1, h2, ad);
  update public.profiles set role = 'host' where id in (h1, h2);
  update public.profiles set role = 'admin' where id = ad;
  -- с 17.12.2026 без подтверждённого номера нельзя писать, бронировать и публиковать (миграция 039) — номера ставит бот, здесь служебно
  update public.profiles set phone = '+9960000000' || translate(right(id::text, 2), 'ab', '12'), phone_verified_at = now() where id in (g1, g2, h1, h2);
  insert into public._rls_test (who, test, ok, info)
  select 'служебно', 'профили созданы триггером', count(*) = 5, count(*)::text from public.profiles where id in (g1, g2, h1, h2, ad);
end $$;

-- Помощник: выполнить SQL от имени пользователя (null — посетитель без входа) и записать результат.
-- expect: 'ok' — должно пройти; 'error' — база должна запретить; 'rows:N' — запрос вернёт/затронет N строк
create or replace function pg_temp.check_as(u uuid, who text, test text, expect text, q text) returns void language plpgsql as $f$
declare cnt int; err text;
begin
  perform set_config('request.jwt.claims', case when u is null then '{"role":"anon"}' else json_build_object('sub', u, 'role', 'authenticated')::text end, true);
  execute format('set local role %I', case when u is null then 'anon' else 'authenticated' end);
  begin
    execute q;
    get diagnostics cnt = row_count;
    reset role;
    insert into public._rls_test (who, test, ok, info)
    values (who, test, case when expect = 'ok' then true when expect like 'rows:%' then cnt = split_part(expect, ':', 2)::int else false end, 'строк: ' || cnt);
  exception when others then
    err := sqlerrm;
    reset role;
    insert into public._rls_test (who, test, ok, info) values (who, test, expect = 'error', err);
  end;
end $f$;

-- Хозяин 1 создаёт и публикует объявление
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'создаёт черновик', 'ok',
  $q$insert into public.listings (id, owner_id, status, host_name, address) values ('rls-l1', '00000000-0000-4000-8000-0000000000b1', 'draft', 'Хозяин Один', 'ул. Секретная, 7')$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'публикует заполненное', 'rows:1',
  $q$update public.listings set status = 'published', scene = 'beach', settlement = 'Чолпон-Ата', title = 'Тестовый дом у озера', description = 'Описание тестового объявления длиной больше сорока символов для проверки.', price_per_night = 5000,
     images = array['https://x.test/1.jpg', 'https://x.test/2.jpg', 'https://x.test/3.jpg'] where id = 'rls-l1'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'не может создать объявление сразу «снятым»', 'error',
  $q$insert into public.listings (id, owner_id, status) values ('rls-l2', '00000000-0000-4000-8000-0000000000b1', 'blocked')$q$);
-- своё объявление хозяин удалять может (миграция 017) — это проверяем в самом конце; чужое — нет
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b2', 'хозяин 2', 'не удаляет чужое объявление', 'rows:0',
  $q$delete from public.listings where id = 'rls-l1'$q$);

-- Хозяин 2 и чужое объявление
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b2', 'хозяин 2', 'не меняет чужое объявление', 'rows:0',
  $q$update public.listings set title = 'взлом' where id = 'rls-l1'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b2', 'хозяин 2', 'не видит чужой адрес', 'rows:0',
  $q$select address from public.listings where id = 'rls-l1'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b2', 'хозяин 2', 'не создаёт объявление от чужого имени', 'error',
  $q$insert into public.listings (id, owner_id) values ('rls-l3', '00000000-0000-4000-8000-0000000000b1')$q$);

-- Посетитель без входа
select pg_temp.check_as(null, 'без входа', 'видит опубликованное в витрине', 'rows:1', $q$select id from public.listings_public where id = 'rls-l1'$q$);
select pg_temp.check_as(null, 'без входа', 'не видит таблицу объявлений (адреса)', 'rows:0', $q$select address from public.listings$q$);
select pg_temp.check_as(null, 'без входа', 'засчитывает просмотр', 'ok', $q$insert into public.listing_views (listing_id) values ('rls-l1')$q$);
select pg_temp.check_as(null, 'без входа', 'не бронирует', 'error',
  $q$insert into public.bookings (listing_id, check_in, check_out) values ('rls-l1', current_date + 10, current_date + 12)$q$);
select pg_temp.check_as(null, 'без входа', 'не видит профили', 'rows:0', $q$select id from public.profiles$q$);

-- Гость 1 бронирует, пишет, жалуется
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a1', 'гость 1', 'отправляет запрос на бронь', 'ok',
  $q$insert into public.bookings (listing_id, guest_name, check_in, check_out, guests, total) values ('rls-l1', 'Гость Один', current_date + 10, current_date + 13, '{"adults":2,"children":0,"pets":0}', 15000)$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a1', 'гость 1', 'прошедшие даты — запрет', 'error',
  $q$insert into public.bookings (listing_id, check_in, check_out) values ('rls-l1', current_date - 5, current_date - 2)$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a1', 'гость 1', '40 гостей — запрет', 'error',
  $q$insert into public.bookings (listing_id, check_in, check_out, guests) values ('rls-l1', current_date + 20, current_date + 22, '{"adults":40,"children":0,"pets":0}')$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a1', 'гость 1', 'бронь от чужого имени не пройдёт (гость = вошедший)', 'rows:0',
  $q$select 1 from public.bookings where guest_id <> '00000000-0000-4000-8000-0000000000a1'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a1', 'гость 1', 'адрес до подтверждения скрыт', 'rows:0',
  $q$select 1 where public.listing_address('rls-l1') is not null$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a1', 'гость 1', 'пишет хозяину', 'ok',
  $q$insert into public.messages (listing_id, guest_id, body) values ('rls-l1', '00000000-0000-4000-8000-0000000000a1', 'Здравствуйте!')$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a1', 'гость 1', 'не подтверждает свою бронь сам', 'error',
  $q$update public.bookings set status = 'confirmed' where guest_id = '00000000-0000-4000-8000-0000000000a1'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a1', 'гость 1', 'добавляет в избранное', 'ok', $q$insert into public.favorites (listing_id) values ('rls-l1')$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a1', 'гость 1', 'жалуется', 'ok', $q$insert into public.reports (listing_id, reason, text) values ('rls-l1', 'photos', 'тест')$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a1', 'гость 1', 'не выдаёт себе админа', 'error',
  $q$update public.profiles set role = 'admin' where id = '00000000-0000-4000-8000-0000000000a1'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a1', 'гость 1', 'не видит чужие профили', 'rows:1', $q$select id from public.profiles$q$);

-- Гость 2 — посторонний
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a2', 'гость 2', 'не видит чужие брони', 'rows:0', $q$select id from public.bookings$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a2', 'гость 2', 'не видит чужую переписку', 'rows:0', $q$select id from public.messages$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a2', 'гость 2', 'не пишет в чужой диалог', 'error',
  $q$insert into public.messages (listing_id, guest_id, body) values ('rls-l1', '00000000-0000-4000-8000-0000000000a1', 'чужой')$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a2', 'гость 2', 'не видит чужое избранное', 'rows:0', $q$select 1 from public.favorites$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a2', 'гость 2', 'не видит чужие жалобы', 'rows:0', $q$select 1 from public.reports$q$);

-- Хозяин 1 отвечает и подтверждает
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'видит запрос к своему объекту', 'rows:1', $q$select id from public.bookings$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'видит переписку', 'rows:1', $q$select id from public.messages$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'отвечает гостю', 'ok',
  $q$insert into public.messages (listing_id, guest_id, body) values ('rls-l1', '00000000-0000-4000-8000-0000000000a1', 'Добро пожаловать!')$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'не меняет сумму брони', 'error', $q$update public.bookings set total = 1$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'подтверждает бронь', 'rows:1', $q$update public.bookings set status = 'confirmed'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'видит просмотры своего объекта', 'rows:1', $q$select 1 from public.listing_views where listing_id = 'rls-l1'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'не бронирует (бронируют гости)', 'error',
  $q$insert into public.bookings (listing_id, check_in, check_out) values ('rls-l1', current_date + 30, current_date + 32)$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'не видит жалобы на себя', 'rows:0', $q$select 1 from public.reports$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'не снимает объявление «как модератор»', 'error',
  $q$update public.listings set status = 'blocked' where id = 'rls-l1'$q$);

-- После подтверждения гость видит адрес
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a1', 'гость 1', 'после подтверждения видит адрес', 'rows:1',
  $q$select 1 where public.listing_address('rls-l1') = 'ул. Секретная, 7'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a2', 'гость 2', 'адрес чужой брони не видит', 'rows:0',
  $q$select 1 where public.listing_address('rls-l1') is not null$q$);

-- Администратор
select pg_temp.check_as('00000000-0000-4000-8000-0000000000c1', 'админ', 'видит жалобы', 'rows:1', $q$select 1 from public.reports$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000c1', 'админ', 'снимает объявление с причиной', 'rows:1',
  $q$update public.listings set status = 'blocked', moderation = '{"reason":"тест","at":"2026-12-01T00:00:00Z"}' where id = 'rls-l1'$q$);
select pg_temp.check_as(null, 'без входа', 'снятое пропало из витрины', 'rows:0', $q$select 1 from public.listings_public where id = 'rls-l1'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'не возвращает снятое в поиск', 'error',
  $q$update public.listings set status = 'published' where id = 'rls-l1'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'просит повторную проверку', 'rows:1',
  $q$update public.listings set moderation = moderation || '{"recheckRequested":true}' where id = 'rls-l1'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000c1', 'админ', 'блокирует гостя 2', 'rows:1',
  $q$update public.profiles set blocked = true where id = '00000000-0000-4000-8000-0000000000a2'$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000c1', 'админ', 'видит всех пользователей', 'rows:5', $q$select id from public.profiles where email like 'rls-%@solnce.test'$q$);

-- Заблокированный
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a2', 'гость 2 (заблокирован)', 'не жалуется', 'error', $q$insert into public.reports (listing_id, reason) values ('rls-l1', 'other')$q$);
select pg_temp.check_as('00000000-0000-4000-8000-0000000000a2', 'гость 2 (заблокирован)', 'не снимает блокировку сам', 'error',
  $q$update public.profiles set blocked = false where id = '00000000-0000-4000-8000-0000000000a2'$q$);

-- хозяин удаляет своё объявление (миграция 017)
select pg_temp.check_as('00000000-0000-4000-8000-0000000000b1', 'хозяин 1', 'удаляет своё объявление', 'rows:1',
  $q$delete from public.listings where id = 'rls-l1'$q$);

-- Итог (уборка — отдельным файлом tests/rls_cleanup.sql)
select n, who, test, case when ok then '✓' else '✗ ОШИБКА' end as result, info from public._rls_test order by n;
