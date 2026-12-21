-- 052: гость убирает отменённые поездки из своего списка.
-- Бронь не удаляется: она общая с хозяином и нужна для статистики и споров. Скрывается только у гостя (на всех его устройствах).
-- Скрыть можно только свою отменённую бронь; вернуть — удалить строку. Если бронь снова станет действующей, сайт её покажет.

create table if not exists public.booking_hidden (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  booking_id uuid not null references public.bookings (id) on delete cascade,
  hidden_at  timestamptz not null default now(),
  primary key (user_id, booking_id)
);
alter table public.booking_hidden enable row level security;

drop policy if exists "booking_hidden: own read" on public.booking_hidden;
create policy "booking_hidden: own read" on public.booking_hidden
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "booking_hidden: guest hides cancelled" on public.booking_hidden;
create policy "booking_hidden: guest hides cancelled" on public.booking_hidden
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.bookings b where b.id = booking_id and b.guest_id = auth.uid() and b.status = 'cancelled')
  );

drop policy if exists "booking_hidden: own restore" on public.booking_hidden;
create policy "booking_hidden: own restore" on public.booking_hidden
  for delete to authenticated using (user_id = auth.uid());

revoke all on public.booking_hidden from anon, authenticated;
grant select, insert, delete on public.booking_hidden to authenticated;

-- Проверка
select
  (select count(*) from pg_policies where tablename = 'booking_hidden') as policies,                        -- ждём 3
  (select relrowsecurity from pg_class where oid = 'public.booking_hidden'::regclass) as rls_on,            -- ждём true
  has_table_privilege('anon', 'public.booking_hidden', 'select') as anon_reads;                             -- ждём false
