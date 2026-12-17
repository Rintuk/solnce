-- 042: витрины — только для чтения (17 декабря 2026, проверка безопасности)
--  public_profiles и ads_public — «простые» представления: Postgres позволяет менять через них таблицу,
--  а работают они с правами владельца, мимо RLS. Аноним мог переименовать любого человека (public_profiles)
--  и подменить рекламу (ads_public). Сайт через витрины только читает — запись запрещаем всем, кроме сервера.
--  listings_public и promos_public и так неизменяемые — запрещаем тоже, на будущее. Повторный запуск безопасен.

revoke insert, update, delete, truncate on public.public_profiles, public.ads_public, public.listings_public, public.promos_public
  from anon, authenticated, public;

-- Supabase Advisor «Function Search Path Mutable»: у 7 обычных (invoker) функций фиксируем search_path
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public'
             and p.proname in ('images_are_own', 'touch_updated_at', 'is_service', 'radar_alive', 'review_visible', 'radar_key', 'support_files_ok')
  loop
    execute format('alter function %s set search_path = public', f);
  end loop;
end $$;

-- проверка: аноним и вошедший больше ничего не могут изменить через витрины
do $$
declare res text := ''; r text; v text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    foreach v in array array['public_profiles', 'ads_public', 'listings_public', 'promos_public'] loop
      if has_table_privilege(r, 'public.' || v, 'UPDATE') or has_table_privilege(r, 'public.' || v, 'INSERT')
         or has_table_privilege(r, 'public.' || v, 'DELETE') then
        res := res || r || ' может менять ' || v || '; ';
      end if;
    end loop;
  end loop;
  if res <> '' then raise exception 'ОСТАЛОСЬ: %', res; end if;
end $$;

select has_table_privilege('anon', 'public.public_profiles', 'SELECT') as anon_reads_profiles,
       has_table_privilege('anon', 'public.ads_public', 'SELECT') as anon_reads_ads,
       has_table_privilege('anon', 'public.public_profiles', 'UPDATE') as anon_updates_profiles,
       has_table_privilege('authenticated', 'public.ads_public', 'UPDATE') as user_updates_ads;
