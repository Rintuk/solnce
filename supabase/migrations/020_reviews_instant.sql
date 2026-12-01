-- 020: отзывы открываются сразу после отправки — без ожидания второй стороны и 14 дней.
-- Отзывы о гостях по-прежнему видят только хозяева.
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

-- уже написанные, но ещё закрытые — открываем
update public.reviews set published_at = created_at where published_at is null;

-- Хозяину — об отзыве гостя (он сразу открыт, можно ответить); гостю об отзыве хозяина не пишем
create or replace function public.reviews_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if new.direction <> 'guest' then return new; end if;
  select title into t from public.listings where id = new.listing_id;
  perform public.notify(new.target_id, 'review', 'Новый отзыв гостя ' || repeat('★', new.rating),
    coalesce('«' || t || '». ', '') || 'Ответьте на отзыв и оцените гостя',
    '/reviews?b=' || new.booking_id, new.listing_id, 'review_new:' || new.id);
  return new;
end $$;
