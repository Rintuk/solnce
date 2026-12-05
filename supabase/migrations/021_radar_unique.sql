-- 021: без копий радаров. Радар — это условия поиска; одинаковые условия у одного гостя — один радар.
-- Ключ радара: место (без регистра, лишних пробелов, ё=е), даты, гости, тип жилья, удобства, категория, бесплатная отмена.
-- Бюджет (priceMin/priceMax) в ключ не входит: тот же поиск с другим бюджетом — тот же радар, у него просто меняется бюджет.

create or replace function public.radar_key(f jsonb)
returns text language sql immutable as $$
  select md5(jsonb_build_object(
    'q',  nullif(replace(lower(regexp_replace(btrim(coalesce(f->>'query', '')), '\s+', ' ', 'g')), 'ё', 'е'), ''),
    'c',  f->'category',
    'g',  f->'guests',
    'ci', f->'checkIn',
    'co', f->'checkOut',
    'fc', coalesce((f->>'freeCancellation')::boolean, false),
    't',  (select jsonb_agg(x order by x) from jsonb_array_elements_text(case when jsonb_typeof(f->'types') = 'array' then f->'types' else '[]' end) x),
    'a',  (select jsonb_agg(x order by x) from jsonb_array_elements_text(case when jsonb_typeof(f->'amenities') = 'array' then f->'amenities' else '[]' end) x)
  )::text);
$$;

-- Уже существующие копии: оставляем одну — с предложениями хозяев, затем включённую, затем самую раннюю
with ranked as (
  select r.id,
         row_number() over (
           partition by r.user_id, public.radar_key(r.filters)
           order by (exists (select 1 from public.offers o where o.radar_id = r.id)) desc, r.active desc, r.created_at
         ) as n
  from public.radars r
)
delete from public.radars where id in (select id from ranked where n > 1);

create unique index if not exists radars_user_key_uniq on public.radars (user_id, public.radar_key(filters));

-- Понятная ошибка вместо «duplicate key»
create or replace function public.radars_insert_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service() then return new; end if;
  new.user_id := auth.uid();
  if (select count(*) from public.radars where user_id = new.user_id) >= 20 then
    raise exception 'Не больше 20 радаров';
  end if;
  if exists (select 1 from public.radars where user_id = new.user_id and public.radar_key(filters) = public.radar_key(new.filters)) then
    raise exception 'Такой радар уже есть';
  end if;
  return new;
end $$;
