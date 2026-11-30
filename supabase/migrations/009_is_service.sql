-- Точное правило «служебный запрос»: SQL Editor / миграции (роль не переключена) или ключ service_role.
-- Раньше служебным считался любой запрос без пользователя — в том числе посетитель без входа.
create or replace function public.is_service()
returns boolean language sql stable as $$
  select coalesce(current_setting('role', true), 'none') in ('none', 'postgres', 'supabase_admin', 'service_role')
      or coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
      or coalesce((current_setting('request.jwt.claims', true))::jsonb ->> 'role', '') = 'service_role';
$$;
