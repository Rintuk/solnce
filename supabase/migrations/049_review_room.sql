-- 049. Оценки гостей по номерам: в отзыв гостя записываем категорию номера из брони (bookings.room_id),
-- чтобы на странице объекта показать оценку и отзывы именно этого номера.

alter table public.reviews add column if not exists room_id text check (char_length(room_id) <= 64);
create index if not exists reviews_listing_room_idx on public.reviews (listing_id, room_id) where direction = 'guest';

-- уже написанные отзывы — номер из их брони
update public.reviews r set room_id = b.room_id
  from public.bookings b
  where b.id = r.booking_id and r.room_id is null and b.room_id is not null;

-- Новый отзыв: всё как в 020, плюс номер из брони (сам автор его не задаёт)
create or replace function public.reviews_insert_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
  allowed text[];
begin
  if public.is_service() then return new; end if;
  if not public.is_active() then raise exception 'Аккаунт заблокирован'; end if;
  select * into b from public.bookings where id = new.booking_id;
  if b.id is null then raise exception 'Бронь не найдена'; end if;
  if b.status not in ('confirmed', 'completed') then raise exception 'Отзыв можно оставить только после подтверждённой брони'; end if;
  if b.check_out > current_date then raise exception 'Отзыв можно оставить после выезда'; end if;
  if current_date > b.check_out + 14 then raise exception 'Срок для отзыва прошёл — 14 дней после выезда'; end if;

  new.author_id := auth.uid();
  if new.direction = 'guest' then
    if b.guest_id is distinct from auth.uid() then raise exception 'Отзыв о жилье пишет гость этой брони'; end if;
    new.target_id := b.host_id;
    allowed := array['clean', 'accuracy', 'communication', 'value'];
  else
    if b.host_id is distinct from auth.uid() then raise exception 'Отзыв о госте пишет хозяин этой брони'; end if;
    new.target_id := b.guest_id;
    allowed := array['clean', 'communication', 'rules'];
  end if;

  if jsonb_typeof(new.scores) <> 'object'
     or exists (select 1 from jsonb_each(new.scores) e
                where not (e.key = any(allowed)) or jsonb_typeof(e.value) <> 'number' or e.value::text !~ '^[1-5]$') then
    raise exception 'Неверные оценки';
  end if;

  new.listing_id := b.listing_id;
  new.room_id := b.room_id;
  new.author_name := coalesce((select nullif(split_part(trim(full_name), ' ', 1), '') from public.profiles where id = auth.uid()), '');
  new.text := trim(new.text);
  new.reply := null;
  new.reply_at := null;
  new.stay_month := date_trunc('month', b.check_out)::date;
  new.window_ends := (b.check_out + 15)::timestamptz;
  new.created_at := now();
  new.published_at := now(); -- открывается сразу
  return new;
end $$;

-- Проверка: колонка есть (1) и сколько отзывов получили номер
select (select count(*) from information_schema.columns where table_name = 'reviews' and column_name = 'room_id') as col,
       (select count(*) from public.reviews where room_id is not null) as with_room;
