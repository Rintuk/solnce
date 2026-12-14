-- 038: поддержка — обращения (тикеты) с перепиской, скриншотами, оценкой и уведомлениями (14 декабря 2026)
--  Пользователь пишет из «Профиль → Помощь и поддержка» (/support), администратор отвечает в /admin/support.
--  Все изменения — только через функции support_* (security definer): у таблиц нет политик на запись.
--  Повторный запуск безопасен.

-- ---------- Обращения ----------
create sequence if not exists public.support_ticket_no start 1001;

create table if not exists public.support_tickets (
  id              uuid primary key default gen_random_uuid(),
  no              bigint not null unique default nextval('public.support_ticket_no'),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  topic           text not null check (topic in ('booking', 'listing', 'payment', 'account', 'bug', 'idea', 'complaint', 'other')),
  subject         text not null check (char_length(subject) between 3 and 140),
  -- new — новое; progress — в работе (поддержка взяла или пользователь дописал); waiting — ждём ответа пользователя;
  -- closed — решено (само закрывается через 7 дней в «waiting»)
  status          text not null default 'new' check (status in ('new', 'progress', 'waiting', 'closed')),
  priority        text not null default 'normal' check (priority in ('normal', 'high')),
  listing_id      text,
  booking_id      text,
  -- роль, устройство, страница, откуда пришёл, — для поддержки
  meta            jsonb not null default '{}'::jsonb check (pg_column_size(meta) <= 2000),
  -- кто что не прочитал
  user_unread     boolean not null default false,
  staff_unread    boolean not null default true,
  last_preview    text not null default '',
  last_from_staff boolean not null default false,
  rating          smallint check (rating between 1 and 5),
  rating_comment  text check (char_length(rating_comment) <= 500),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  closed_at       timestamptz
);
create index if not exists support_tickets_user on public.support_tickets (user_id, updated_at desc);
create index if not exists support_tickets_status on public.support_tickets (status, updated_at desc);

-- ---------- Сообщения ----------
create table if not exists public.support_messages (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid not null references public.support_tickets (id) on delete cascade,
  author_id   uuid references public.profiles (id) on delete set null,
  from_staff  boolean not null default false,
  -- заметка для своих: пользователь её не видит
  internal    boolean not null default false,
  body        text not null default '' check (char_length(body) <= 4000),
  files       text[] not null default '{}' check (cardinality(files) <= 4),
  created_at  timestamptz not null default now()
);
create index if not exists support_messages_ticket on public.support_messages (ticket_id, created_at);

alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;

drop policy if exists "support tickets: own or admin" on public.support_tickets;
create policy "support tickets: own or admin" on public.support_tickets
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "support messages: own public or admin" on public.support_messages;
create policy "support messages: own public or admin" on public.support_messages
  for select using (
    public.is_admin()
    or (not internal and exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = auth.uid()))
  );

grant select on public.support_tickets, public.support_messages to authenticated;
revoke insert, update, delete on public.support_tickets, public.support_messages from anon, authenticated;

-- ---------- Скриншоты: закрытое хранилище ----------
-- Путь: <id владельца обращения>/<файл>. Читают владелец и администраторы.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('support-files', 'support-files', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "support files: upload" on storage.objects;
create policy "support files: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'support-files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "support files: read" on storage.objects;
create policy "support files: read" on storage.objects for select to authenticated
  using (bucket_id = 'support-files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------- Уведомления ----------
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'radar_new', 'radar_dates', 'radar_price', 'message', 'booking_new', 'booking_confirmed', 'booking_cancelled',
  'trip_reminder', 'moderation', 'offer', 'demand', 'review', 'support'));

-- Файлы сообщения должны лежать в папке владельца обращения
create or replace function public.support_files_ok(p_owner uuid, p_files text[])
returns boolean language sql immutable as $$
  select coalesce(bool_and(f like p_owner::text || '/%' and f !~ '\.\.'), true) from unnest(coalesce(p_files, '{}')) f;
$$;

-- прежняя версия без p_meta (если запускали черновик)
drop function if exists public.support_create(text, text, text, text[], text, text);

-- ---------- Новое обращение ----------
create or replace function public.support_create(p_topic text, p_subject text, p_body text,
                                                 p_files text[] default '{}', p_listing text default null, p_booking text default null,
                                                 p_meta jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  t public.support_tickets;
  who text;
  a record;
begin
  if me is null then raise exception 'Нужно войти'; end if;
  if (select count(*) from public.support_tickets where user_id = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Слишком много обращений за сутки. Допишите в уже открытое';
  end if;
  if char_length(trim(coalesce(p_body, ''))) < 5 and cardinality(coalesce(p_files, '{}')) = 0 then
    raise exception 'Опишите вопрос подробнее';
  end if;
  if not public.support_files_ok(me, p_files) then raise exception 'Неверный файл'; end if;

  -- жалобы — выше в очереди
  insert into public.support_tickets (user_id, topic, subject, listing_id, booking_id, last_preview, meta, priority)
  values (me, p_topic, trim(p_subject), nullif(p_listing, ''), nullif(p_booking, ''), left(trim(p_body), 160),
          coalesce(p_meta, '{}'::jsonb), case when p_topic = 'complaint' then 'high' else 'normal' end)
  returning * into t;
  insert into public.support_messages (ticket_id, author_id, body, files)
  values (t.id, me, trim(p_body), coalesce(p_files, '{}'));

  select nullif(full_name, '') into who from public.profiles where id = me;
  for a in select id from public.profiles where role = 'admin' and not blocked and id <> me loop
    perform public.notify(a.id, 'support', 'Обращение № ' || t.no || ' · ' || coalesce(who, 'Пользователь'),
                          t.subject, '/admin/support?t=' || t.id, null, null);
  end loop;
  return jsonb_build_object('id', t.id, 'no', t.no);
end $$;

-- ---------- Сообщение в обращение (пользователь или поддержка) ----------
create or replace function public.support_send(p_ticket uuid, p_body text, p_files text[] default '{}', p_internal boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  t public.support_tickets;
  staff boolean;
  mid uuid;
  who text;
  a record;
begin
  select * into t from public.support_tickets where id = p_ticket;
  if not found then raise exception 'Обращение не найдено'; end if;
  staff := public.is_admin() and t.user_id <> me;
  if not staff and t.user_id <> me then raise exception 'Нет доступа'; end if;
  if char_length(trim(coalesce(p_body, ''))) = 0 and cardinality(coalesce(p_files, '{}')) = 0 then
    raise exception 'Пустое сообщение';
  end if;
  if not public.support_files_ok(t.user_id, p_files) then raise exception 'Неверный файл'; end if;

  insert into public.support_messages (ticket_id, author_id, from_staff, internal, body, files)
  values (t.id, me, staff, staff and coalesce(p_internal, false), trim(coalesce(p_body, '')), coalesce(p_files, '{}'))
  returning id into mid;

  if staff and coalesce(p_internal, false) then
    update public.support_tickets set updated_at = now() where id = t.id;
    return mid;
  end if;

  update public.support_tickets set
    status = case when staff then 'waiting' when t.status = 'new' then 'new' else 'progress' end,
    closed_at = null,
    user_unread = staff,
    staff_unread = not staff,
    last_from_staff = staff,
    last_preview = left(coalesce(nullif(trim(p_body), ''), '📎 Фото'), 160),
    updated_at = now()
  where id = t.id;

  if staff then
    -- одно непрочитанное уведомление на обращение: новое заменяет старое
    update public.notifications set read_at = now()
     where user_id = t.user_id and kind = 'support' and url = '/support?t=' || t.id and read_at is null;
    perform public.notify(t.user_id, 'support', 'Ответ поддержки · № ' || t.no,
                          left(coalesce(nullif(trim(p_body), ''), 'Поддержка прислала фото'), 140), '/support?t=' || t.id, null, null);
  else
    select nullif(full_name, '') into who from public.profiles where id = me;
    for a in select id from public.profiles where role = 'admin' and not blocked and id <> me loop
      update public.notifications set read_at = now()
       where user_id = a.id and kind = 'support' and url = '/admin/support?t=' || t.id and read_at is null;
      perform public.notify(a.id, 'support', 'Обращение № ' || t.no || ' · ' || coalesce(who, 'Пользователь'),
                            left(coalesce(nullif(trim(p_body), ''), 'Прислал фото'), 140), '/admin/support?t=' || t.id, null, null);
    end loop;
  end if;
  return mid;
end $$;

-- ---------- Прочитано ----------
create or replace function public.support_read(p_ticket uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t public.support_tickets;
begin
  select * into t from public.support_tickets where id = p_ticket;
  if not found then return; end if;
  if t.user_id = me then
    update public.support_tickets set user_unread = false where id = t.id and user_unread;
    update public.notifications set read_at = now()
     where user_id = me and kind = 'support' and url = '/support?t=' || t.id and read_at is null;
  elsif public.is_admin() then
    update public.support_tickets set staff_unread = false where id = t.id and staff_unread;
    update public.notifications set read_at = now()
     where user_id = me and kind = 'support' and url = '/admin/support?t=' || t.id and read_at is null;
  end if;
end $$;

-- ---------- Статус и важность (пользователь — только «решено» и оценка) ----------
create or replace function public.support_set(p_ticket uuid, p_status text default null, p_priority text default null,
                                              p_rating int default null, p_comment text default null)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t public.support_tickets; staff boolean;
begin
  select * into t from public.support_tickets where id = p_ticket;
  if not found then raise exception 'Обращение не найдено'; end if;
  staff := public.is_admin();
  if t.user_id <> me and not staff then raise exception 'Нет доступа'; end if;

  if p_status is not null then
    -- пользователь: «Вопрос решён» (closed) или «Нет, не решён» (progress — откроется заново)
    if not staff and p_status not in ('closed', 'progress') then raise exception 'Нет доступа'; end if;
    update public.support_tickets
       set status = p_status,
           closed_at = case when p_status = 'closed' then now() else null end,
           staff_unread = case when p_status = 'closed' then false when not staff then true else staff_unread end,
           updated_at = now()
     where id = t.id;
  end if;
  if p_priority is not null then
    if not staff then raise exception 'Нет доступа'; end if;
    update public.support_tickets set priority = p_priority where id = t.id;
  end if;
  if p_rating is not null then
    if t.user_id <> me then raise exception 'Оценку ставит автор обращения'; end if;
    update public.support_tickets set rating = p_rating, rating_comment = nullif(left(trim(coalesce(p_comment, '')), 500), '') where id = t.id;
  end if;
end $$;

revoke all on function public.support_files_ok(uuid, text[]) from public, anon;
revoke all on function public.support_create(text, text, text, text[], text, text, jsonb) from public, anon;
revoke all on function public.support_send(uuid, text, text[], boolean) from public, anon;
revoke all on function public.support_read(uuid) from public, anon;
revoke all on function public.support_set(uuid, text, text, int, text) from public, anon;
grant execute on function public.support_create(text, text, text, text[], text, text, jsonb) to authenticated;
grant execute on function public.support_send(uuid, text, text[], boolean) to authenticated;
grant execute on function public.support_read(uuid) to authenticated;
grant execute on function public.support_set(uuid, text, text, int, text) to authenticated;

-- Живые обновления: новое сообщение сразу появляется в открытой переписке
do $$ begin
  alter publication supabase_realtime add table public.support_tickets;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.support_messages;
exception when duplicate_object then null; end $$;

-- Ответ поддержки без реакции 7 дней — обращение закрывается само
create or replace function public.support_autoclose()
returns void language sql security definer set search_path = public as $$
  update public.support_tickets set status = 'closed', closed_at = now()
   where status = 'waiting' and updated_at < now() - interval '7 days';
$$;
revoke all on function public.support_autoclose() from public, anon, authenticated;
do $$ begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'uplace-support-autoclose';
  perform cron.schedule('uplace-support-autoclose', '30 2 * * *', 'select public.support_autoclose()');
exception when others then raise notice 'pg_cron: %', sqlerrm;
end $$;
