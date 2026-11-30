-- Уборка после tests/rls_test.sql: всё тестовое удаляется
delete from public.listings where id like 'rls-%';
delete from auth.users where email like 'rls-%@solnce.test';
drop table if exists public._rls_test;
select 'убрано' as result,
  (select count(*) from auth.users where email like 'rls-%@solnce.test') as users_left,
  (select count(*) from public.listings where id like 'rls-%') as listings_left;
