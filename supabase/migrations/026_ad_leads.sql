-- 026: заявки рекламодателей со страницы «Реклама на Uplace» (/business), 9 декабря 2026.
-- Оставить заявку может любой — и без аккаунта (кафе, пансионаты); читает и закрывает администратор.

create table if not exists public.ad_leads (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 2 and 80),
  business    text not null check (char_length(btrim(business)) between 2 and 120),
  contact     text not null check (char_length(btrim(contact)) between 5 and 80),
  kind        text not null default 'other' check (kind in ('banner', 'hot', 'coupon', 'resort', 'other')),
  message     text not null default '' check (char_length(message) <= 600),
  author_id   uuid default auth.uid() references auth.users (id) on delete set null,
  status      text not null default 'new' check (status in ('new', 'done')),
  created_at  timestamptz not null default now()
);
create index if not exists ad_leads_new on public.ad_leads (status, created_at desc);

alter table public.ad_leads enable row level security;

-- отправить заявку: только новую, от своего имени (или без аккаунта)
drop policy if exists "ad_leads: insert" on public.ad_leads;
create policy "ad_leads: insert" on public.ad_leads
  for insert to anon, authenticated
  with check (status = 'new' and (author_id is null or author_id = auth.uid()));

drop policy if exists "ad_leads: admin all" on public.ad_leads;
create policy "ad_leads: admin all" on public.ad_leads
  for all using (public.is_admin()) with check (public.is_admin());

grant insert on public.ad_leads to anon, authenticated;
grant select, update, delete on public.ad_leads to authenticated;

-- от спама: не больше 30 заявок в час на весь сайт и 3 в час с одного контакта
create or replace function public.ad_leads_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.ad_leads where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Слишком много заявок, попробуйте через час';
  end if;
  if (select count(*) from public.ad_leads where lower(btrim(contact)) = lower(btrim(new.contact)) and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'Заявка с этим контактом уже отправлена';
  end if;
  new.author_id := auth.uid();
  new.status := 'new';
  return new;
end $$;

drop trigger if exists ad_leads_limit on public.ad_leads;
create trigger ad_leads_limit before insert on public.ad_leads
  for each row execute function public.ad_leads_limit();
