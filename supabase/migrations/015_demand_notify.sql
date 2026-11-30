-- 015: хозяин может включить уведомления о новом «Спросе рядом»
-- Когда гость включает (или меняет) радар и объект хозяина ему почти подходит — хозяину приходит уведомление и пуш.
alter table public.profiles add column if not exists notify_demand boolean not null default false;
grant update (notify_demand) on public.profiles to authenticated;

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'radar_new', 'radar_dates', 'radar_price', 'message', 'booking_new', 'booking_confirmed', 'booking_cancelled',
  'trip_reminder', 'moderation', 'offer', 'demand'));

create or replace function public.radars_demand_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  l public.listings;
  why text;
  f jsonb := new.filters;
  what text;
begin
  if not new.active or not new.share_with_hosts then return new; end if;
  -- при изменении — только если поменялись условия или радар включили/открыли хозяевам
  if tg_op = 'UPDATE' and new.filters is not distinct from old.filters and old.active and old.share_with_hosts then
    return new;
  end if;
  what := concat_ws(' · ',
    case when coalesce(f->>'checkIn', '') <> '' then to_char((f->>'checkIn')::date, 'DD.MM') || '–' || to_char((f->>'checkOut')::date, 'DD.MM') end,
    case when jsonb_typeof(f->'guests') = 'number' then (f->>'guests') || ' гост.' end,
    case when jsonb_typeof(f->'priceMax') = 'number' then 'бюджет ' || (f->>'priceMax') || ' сом/сут' end);
  for l in select li.* from public.listings li join public.profiles p on p.id = li.owner_id
           where li.status = 'published' and p.notify_demand and li.owner_id <> new.user_id loop
    why := public.radar_near(new, l);
    continue when why is null;
    perform public.notify(l.owner_id, 'demand', 'Спрос рядом: гость ищет жильё — ' || coalesce(nullif(l.settlement, ''), 'рядом с вами'),
      coalesce(nullif(what, ''), 'Новый запрос') || '. «' || l.title || '» почти подходит' ||
        case why when 'price' then ' — предложите цену' when 'dates' then ' — заняты даты' else '' end,
      '/host/demand', l.id, 'demand:' || new.id || ':' || l.id);
  end loop;
  return new;
exception when others then
  return new;
end $$;
drop trigger if exists radars_demand_notify on public.radars;
create trigger radars_demand_notify after insert or update on public.radars
  for each row execute function public.radars_demand_notify();
