-- Жалобы гостей на объявления. Запускать после 004_admin.sql.

create table if not exists public.reports (
  id           uuid primary key default gen_random_uuid(),
  listing_id   text not null references public.listings (id) on delete cascade,
  reporter_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason       text not null check (reason in ('fake', 'photos', 'place', 'price', 'contacts', 'rude', 'other')),
  text         text not null default '' check (char_length(text) <= 500),
  status       text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at   timestamptz not null default now(),
  closed_at    timestamptz
);
-- Одна открытая жалоба от человека на объявление — без накруток
create unique index if not exists reports_one_open on public.reports (listing_id, reporter_id) where status = 'open';
create index if not exists reports_open on public.reports (status, created_at desc);

alter table public.reports enable row level security;

-- Жалуется только вошедший и не заблокированный пользователь, от своего имени и только «открытую»
drop policy if exists "reports: insert own" on public.reports;
create policy "reports: insert own" on public.reports
  for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and status = 'open'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and not p.blocked)
  );

-- Свои жалобы человек видит (чтобы не отправлять повторно); хозяин объявления жалобы не видит
drop policy if exists "reports: read own" on public.reports;
create policy "reports: read own" on public.reports
  for select using (reporter_id = auth.uid());

-- Разбирает администратор
drop policy if exists "reports: admin all" on public.reports;
create policy "reports: admin all" on public.reports
  for all using (public.is_admin()) with check (public.is_admin());
