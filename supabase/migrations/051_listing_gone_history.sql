-- 051: хозяин удалил объявление — у гостя остаётся история.
-- • Бронь запоминает объявление на момент запроса: id, название, город, обложку
--   (listing_ref, listing_title, listing_city, listing_photo). После удаления карточка в «Мои поездки»
--   показывает их, а не пустое «Объявление снято».
-- • Переписка по объявлению, где у гостя была бронь (любая, даже отменённая), больше не стирается:
--   оплата идёт напрямую хозяину, и переписка — единственное подтверждение договорённостей.
--   Писать в неё нельзя (только читать); удалить у себя можно, как любой диалог.
--   Чаты без брони (только вопросы) стираются вместе с объявлением, как раньше.

-- ---------- Снимок объявления в брони ----------
alter table public.bookings
  add column if not exists listing_ref   text,
  add column if not exists listing_title text,
  add column if not exists listing_city  text,
  add column if not exists listing_photo text;

create or replace function public.bookings_snapshot()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.listing_ref := new.listing_id;
  select l.title, l.settlement, l.images[1]
    into new.listing_title, new.listing_city, new.listing_photo
    from public.listings l where l.id = new.listing_id;
  return new;
end $$;
revoke all on function public.bookings_snapshot() from public, anon, authenticated;

-- по алфавиту после bookings_insert_guard и bookings_price_guard: объявление уже проверено
drop trigger if exists bookings_snapshot on public.bookings;
create trigger bookings_snapshot before insert on public.bookings
  for each row execute function public.bookings_snapshot();

-- снимок для уже существующих броней (у которых объявление ещё есть)
update public.bookings b
   set listing_ref = b.listing_id, listing_title = l.title, listing_city = l.settlement, listing_photo = l.images[1]
  from public.listings l
 where l.id = b.listing_id and b.listing_ref is null;

-- ---------- Переписка переживает удаление объявления ----------
do $$
declare c text;
begin
  for c in
    select con.conname from pg_constraint con
     where con.conrelid = 'public.messages'::regclass and con.contype = 'f'
       and con.confrelid = 'public.listings'::regclass
  loop
    execute format('alter table public.messages drop constraint %I', c);
  end loop;
end $$;

-- чаты без брони удаляются вместе с объявлением (до отвязки броней — пока listing_id ещё на месте)
create or replace function public.listings_drop_chats()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.messages m
   where m.listing_id = old.id
     and not exists (select 1 from public.bookings b where b.listing_id = old.id and b.guest_id = m.guest_id);
  delete from public.chat_reads r
   where r.listing_id = old.id
     and not exists (select 1 from public.messages m where m.listing_id = old.id and m.guest_id = r.guest_id);
  delete from public.chat_hidden h
   where h.listing_id = old.id
     and not exists (select 1 from public.messages m where m.listing_id = old.id and m.guest_id = h.guest_id);
  return old;
end $$;
revoke all on function public.listings_drop_chats() from public, anon, authenticated;

drop trigger if exists listings_drop_chats on public.listings;
create trigger listings_drop_chats before delete on public.listings
  for each row execute function public.listings_drop_chats();

-- писать в переписку по удалённому объявлению нельзя — понятный текст ошибки
create or replace function public.messages_insert_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() then return new; end if;
  new.sender_id := auth.uid();
  new.host_id := public.listing_owner(new.listing_id);
  new.created_at := now();
  if new.host_id is null then raise exception 'Объявление снято — переписка сохранена только для чтения'; end if;
  if new.sender_id <> new.guest_id and new.sender_id <> new.host_id then raise exception 'Нельзя писать в чужой диалог'; end if;
  if new.guest_id = new.host_id then raise exception 'Нельзя писать самому себе'; end if;
  return new;
end $$;

-- Проверка
select
  (select count(*) from pg_trigger where tgname in ('bookings_snapshot', 'listings_drop_chats')) as triggers_ok,     -- ждём 2
  (select count(*) from pg_constraint where conrelid = 'public.messages'::regclass and confrelid = 'public.listings'::regclass) as messages_fk, -- ждём 0
  (select count(*) from public.bookings where listing_id is not null and listing_ref is null) as no_snapshot;       -- ждём 0
