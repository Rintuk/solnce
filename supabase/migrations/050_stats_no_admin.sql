-- 050: статистика без администраторов и с отсчётом от запуска (18.12.2026).
-- 1) Действия администратора не записываются (события и просмотры объявлений молча пропускаются).
-- 2) Сводка admin_analytics не считает администраторов и всё, что было до запуска: брони, регистрации, избранное.
-- Повторный запуск безопасен.

/* ---------- Не записывать действия администратора ---------- */
create or replace function public.events_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() then return new; end if;
  if public.is_admin() then return null; end if;
  -- один браузер — до 120 в минуту; один адрес (много людей за мобильным оператором) — до 1500 в минуту
  if not public.rate_take('event', 120, interval '1 minute', 'vid:' || new.vid) then return null; end if;
  if not public.rate_take('event_ip', 1500, interval '1 minute') then return null; end if;
  return new;
end $$;

create or replace function public.listing_views_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() then return new; end if;
  if public.is_admin() then return null; end if;
  if auth.uid() is not null then
    if not public.rate_take('view:' || new.listing_id, 1, interval '30 minutes') then return null; end if;
  -- без входа считаем по адресу, а за одним адресом мобильного оператора бывает много людей — лимит мягче
  elsif not public.rate_take('view:' || new.listing_id, 5, interval '10 minutes') then
    return null;
  end if;
  return new;
end $$;
revoke all on function public.events_rate() from public, anon, authenticated;
revoke all on function public.listing_views_rate() from public, anon, authenticated;

/* ---------- Сводка для панели ---------- */
create or replace function public.admin_analytics(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  d    int := greatest(1, least(coalesce(p_days, 30), 365));
  t1   timestamptz := now();
  t0   timestamptz := now() - make_interval(days => d);
  tp   timestamptz := now() - make_interval(days => d * 2);
  tz   text := 'Asia/Bishkek';
  -- отсчёт статистики: запуск сайта; всё, что раньше, — тесты
  s0   timestamptz := timestamptz '2026-12-18 00:00:00+06';
  res  jsonb;
begin
  if not public.is_admin() then
    raise exception 'Только для администратора';
  end if;

  -- администраторы — не посетители: их действия, брони, регистрации и избранное не считаем
  with adm as (select id from profiles where role = 'admin'),
       ev as (select * from events where at >= s0 and (user_id is null or user_id not in (select id from adm))),
       cur as (select * from ev where at >= t0 and at < t1),
       prev as (select * from ev where at >= tp and at < t0),
       bk as (select * from bookings where created_at >= s0 and guest_id not in (select id from adm)),
       pr as (select * from profiles where created_at >= s0 and role <> 'admin'),
       fv as (select * from favorites where created_at >= s0 and user_id not in (select id from adm))
  select jsonb_build_object(
    'days', d,
    'kpi', jsonb_build_object(
      'visitors',      jsonb_build_array((select count(distinct vid) from cur), (select count(distinct vid) from prev)),
      'sessions',      jsonb_build_array((select count(distinct sid) from cur), (select count(distinct sid) from prev)),
      'searches',      jsonb_build_array((select count(*) from cur where kind = 'search'), (select count(*) from prev where kind = 'search')),
      'views',         jsonb_build_array((select count(*) from cur where kind = 'listing_view'), (select count(*) from prev where kind = 'listing_view')),
      'requests',      jsonb_build_array((select count(*) from bk where created_at >= t0), (select count(*) from bk where created_at >= tp and created_at < t0)),
      'confirmed',     jsonb_build_array((select count(*) from bk where created_at >= t0 and status in ('confirmed', 'completed')), (select count(*) from bk where created_at >= tp and created_at < t0 and status in ('confirmed', 'completed'))),
      'signups',       jsonb_build_array((select count(*) from pr where created_at >= t0), (select count(*) from pr where created_at >= tp and created_at < t0)),
      'favorites',     jsonb_build_array((select count(*) from fv where created_at >= t0), (select count(*) from fv where created_at >= tp and created_at < t0)),
      'returning',     (select count(distinct c.vid) from cur c where exists (select 1 from ev e where e.vid = c.vid and e.at < t0)),
      'pages_per_visit', (select round(count(*) filter (where kind = 'page')::numeric / nullif(count(distinct sid), 0), 1) from cur)
    ),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('day', g.day, 'visitors', coalesce(x.visitors, 0), 'searches', coalesce(x.searches, 0), 'views', coalesce(x.views, 0), 'requests', coalesce(b.n, 0)) order by g.day)
      from (select generate_series((t0 at time zone tz)::date, (t1 at time zone tz)::date, interval '1 day')::date as day) g
      left join (
        select (at at time zone tz)::date as day, count(distinct vid) as visitors,
               count(*) filter (where kind = 'search') as searches, count(*) filter (where kind = 'listing_view') as views
        from cur group by 1
      ) x on x.day = g.day
      left join (select (created_at at time zone tz)::date as day, count(*) as n from bk where created_at >= t0 group by 1) b on b.day = g.day
    ), '[]'::jsonb),
    -- путь до брони: сколько визитов дошли до каждого шага
    'funnel', jsonb_build_array(
      (select count(distinct sid) from cur),
      (select count(distinct sid) from cur where kind = 'search'),
      (select count(distinct sid) from cur where kind = 'listing_view'),
      (select count(distinct sid) from cur where kind = 'booking_open'),
      (select count(distinct sid) from cur where kind = 'booking_sent')
    ),
    'queries', coalesce((
      select jsonb_agg(q order by q.n desc) from (
        select props->>'q' as text, count(*) as n, round(avg(case when props->>'found' ~ '^[0-9]+$' then (props->>'found')::numeric end)) as found
        from cur where kind = 'search' and coalesce(props->>'q', '') <> ''
        group by 1 order by 2 desc limit 10
      ) q
    ), '[]'::jsonb),
    'zero', coalesce((
      select jsonb_agg(z order by z.n desc) from (
        select coalesce(nullif(props->>'q', ''), 'Без места') as text, coalesce(props->>'filters', '') as filters, count(*) as n
        from cur where kind = 'search' and props->>'found' = '0'
        group by 1, 2 order by 3 desc limit 8
      ) z
    ), '[]'::jsonb),
    'filters', coalesce((
      select jsonb_agg(f order by f.n desc) from (
        select k as name, count(*) as n
        from cur, jsonb_array_elements_text(coalesce(props->'used', '[]'::jsonb)) k
        where kind = 'search' group by 1 order by 2 desc limit 10
      ) f
    ), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_agg(c order by c.n desc) from (
        select props->>'cat' as name, count(*) as n from cur where kind = 'category' group by 1 order by 2 desc limit 10
      ) c
    ), '[]'::jsonb),
    'listings', coalesce((
      select jsonb_agg(l order by l.views desc) from (
        select e.listing_id as id, max(li.title) as title, max(li.settlement) as place,
               count(*) filter (where e.kind = 'listing_view') as views,
               count(*) filter (where e.kind = 'favorite') as favs,
               count(*) filter (where e.kind = 'booking_open') as opens,
               count(*) filter (where e.kind = 'booking_sent') as sent
        from cur e left join listings li on li.id = e.listing_id
        where e.listing_id is not null group by 1 order by 4 desc limit 10
      ) l
    ), '[]'::jsonb),
    'hours', coalesce((
      select jsonb_agg(coalesce(x.n, 0) order by h.h) from generate_series(0, 23) h(h)
      left join (select extract(hour from at at time zone tz)::int as h, count(*) as n from cur group by 1) x on x.h = h.h
    ), '[]'::jsonb),
    'weekdays', coalesce((
      select jsonb_agg(coalesce(x.n, 0) order by w.w) from generate_series(1, 7) w(w)
      left join (select extract(isodow from at at time zone tz)::int as w, count(distinct sid) as n from cur group by 1) x on x.w = w.w
    ), '[]'::jsonb),
    'devices', coalesce((select jsonb_object_agg(coalesce(device, 'desktop'), n) from (select device, count(distinct vid) as n from cur group by 1) x), '{}'::jsonb),
    'sources', coalesce((
      select jsonb_agg(s order by s.n desc) from (
        select coalesce(nullif(source, ''), 'Прямые заходы') as name, count(distinct vid) as n from cur group by 1 order by 2 desc limit 8
      ) s
    ), '[]'::jsonb),
    'pages', coalesce((
      select jsonb_agg(p order by p.n desc) from (
        select path, count(*) as n from cur where kind = 'page' group by 1 order by 2 desc limit 10
      ) p
    ), '[]'::jsonb),
    'actions', coalesce((select jsonb_object_agg(kind, n) from (select kind, count(*) as n from cur group by 1) x), '{}'::jsonb),
    'recent_users', coalesce((
      select jsonb_agg(u order by u.created_at desc) from (
        select p.id, p.full_name as name, p.avatar_url as avatar, p.role, p.auth_provider as provider, p.created_at, p.blocked,
               (select max(at) from events e where e.user_id = p.id) as last_seen,
               (select count(*) from events e where e.user_id = p.id and e.at >= t0) as actions
        from profiles p where p.role <> 'admin' order by p.created_at desc limit 8
      ) u
    ), '[]'::jsonb)
  ) into res;
  return res;
end;
$$;
revoke all on function public.admin_analytics(int) from public, anon;
grant execute on function public.admin_analytics(int) to authenticated;
