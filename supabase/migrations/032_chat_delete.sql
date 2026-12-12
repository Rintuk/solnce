-- 032: удаление в чате.
-- Сообщение: автор может удалить своё в течение 5 минут после отправки — оно исчезает у обоих. Потом — нельзя.
-- Диалог: удаляется только у себя (скрывается). У собеседника переписка остаётся — она нужна для жалоб и споров.
-- Новое сообщение после удаления — диалог снова появится, но только с новыми сообщениями.

drop policy if exists "messages: author delete 5 min" on public.messages;
create policy "messages: author delete 5 min" on public.messages
  for delete to authenticated
  using (sender_id = auth.uid() and created_at > now() - interval '5 minutes');
grant delete on public.messages to authenticated;

create table if not exists public.chat_hidden (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  listing_id text not null,
  guest_id   uuid not null,
  hidden_at  timestamptz not null default now(),
  primary key (user_id, listing_id, guest_id)
);
alter table public.chat_hidden enable row level security;

drop policy if exists "chat_hidden: own" on public.chat_hidden;
create policy "chat_hidden: own" on public.chat_hidden
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
grant select, insert, update, delete on public.chat_hidden to authenticated;

-- анонимам удалять и видеть скрытые диалоги нельзя (стандартные права Supabase — отзываем)
revoke delete on public.messages from anon;
revoke all on public.chat_hidden from anon;
