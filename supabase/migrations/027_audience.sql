-- 027: возраст (диапазоном) и пол — по желанию, для подходящей рекламы партнёров.
-- Поля лежат в profiles: читать их могут только сам человек и администратор (политики 001 и 004);
-- в public_profiles (имя для чатов) они не попадают. Рекламодатели получают только общие цифры.

alter table public.profiles add column if not exists age_range text
  check (age_range is null or age_range in ('18-24', '25-29', '30-34', '35-44', '45-54', '55+'));
alter table public.profiles add column if not exists gender text
  check (gender is null or gender in ('female', 'male'));
grant update (age_range, gender) on public.profiles to authenticated;

-- Аудитория для рекламы (админка): только количества по группам, без людей.
-- dim: 'age' | 'gender' | 'role'; value '?' — не указано. Рекламодателям позже — только округлённые доли.
create or replace function public.audience_stats()
returns table (dim text, value text, people bigint)
language sql stable security definer set search_path = public as $$
  with p as (
    select role::text as role, coalesce(age_range, '?') as age, coalesce(gender, '?') as gender
    from public.profiles
    where public.is_admin() and not coalesce(blocked, false) and role <> 'admin'
  )
  select 'age', age, count(*) from p group by age
  union all select 'gender', gender, count(*) from p group by gender
  union all select 'role', role, count(*) from p group by role
$$;
revoke all on function public.audience_stats() from public, anon;
grant execute on function public.audience_stats() to authenticated;
