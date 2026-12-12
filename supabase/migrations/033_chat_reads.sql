-- 033: «прочитано» в чате — в базе, а не в браузере: на любом устройстве одно и то же.
-- chat_unread_count() — сколько непрочитанных сообщений у пользователя во всех диалогах (для значка у «Чата»).

create table if not exists public.chat_reads (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  listing_id text not null,
  guest_id   uuid not null,
  read_at    timestamptz not null default now(),
  primary key (user_id, listing_id, guest_id)
);
alter table public.chat_reads enable row level security;

drop policy if exists "chat_reads: own" on public.chat_reads;
create policy "chat_reads: own" on public.chat_reads
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
grant select, insert, update, delete on public.chat_reads to authenticated;
revoke all on public.chat_reads from anon;

-- Права проверяет RLS сообщений (security invoker): только свои диалоги
create or replace function public.chat_unread_count()
returns int language sql stable security invoker set search_path = public as $$
  select count(*)::int
  from public.messages m
  left join public.chat_reads r on r.user_id = auth.uid() and r.listing_id = m.listing_id and r.guest_id = m.guest_id
  left join public.chat_hidden h on h.user_id = auth.uid() and h.listing_id = m.listing_id and h.guest_id = m.guest_id
  where (m.guest_id = auth.uid() or m.host_id = auth.uid())
    and m.sender_id <> auth.uid()
    and m.created_at > coalesce(r.read_at, '-infinity'::timestamptz)
    and m.created_at > coalesce(h.hidden_at, '-infinity'::timestamptz);
$$;
revoke all on function public.chat_unread_count() from public, anon;
grant execute on function public.chat_unread_count() to authenticated;
