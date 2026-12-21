-- 058: аккаунт нельзя удалить, пока действует бронь; баллы за поездку, которой не было, списываются.
-- • Действует = подтверждена и день выезда ещё не наступил. Касается и гостя (бронь молча исчезала у хозяина),
--   и хозяина (живущий гость оставался без телефона). После выезда или отмены брони удалить можно.
-- • Неподтверждённые запросы гостя перед удалением отзываются — хозяин получает уведомление.
-- • Администратор удаляет пользователя, как раньше: запрет только для удаления самим пользователем.
-- • Поддержка отменила завершённую поездку → «Поездка состоялась» списывается у гостя и хозяина (не больше баланса).

-- Причина, по которой аккаунт сейчас не удалить; null — можно. Сайт спрашивает заранее: фото он стирает до удаления аккаунта.
create or replace function public.my_delete_block()
returns text language sql stable security definer set search_path = public as $$
  select 'У вас есть действующая бронь: ' || coalesce(nullif(b.listing_title, ''), 'жильё') || ', '
         || to_char(b.check_in, 'DD.MM') || '–' || to_char(b.check_out, 'DD.MM')
         || '. Удалить аккаунт можно после выезда или отмены брони'
    from public.bookings b
   where auth.uid() in (b.guest_id, b.host_id) and b.status = 'confirmed' and b.check_out > current_date
   order by b.check_in limit 1;
$$;
revoke all on function public.my_delete_block() from public, anon;
grant execute on function public.my_delete_block() to authenticated;

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  why text;
begin
  if me is null then raise exception 'Нужно войти'; end if;
  if public.is_admin() then raise exception 'Аккаунт администратора удаляется вручную'; end if;
  why := public.my_delete_block();
  if why is not null then raise exception '%', why; end if;
  update public.bookings set status = 'cancelled' where guest_id = me and status = 'pending' and check_out > current_date;
  delete from public.listings where owner_id = me;
  delete from auth.users where id = me;
end $$;

create or replace function public.bonus_on_booking()
returns trigger language plpgsql security definer set search_path = public as $$
declare who uuid; peer uuid; got record;
begin
  if new.status = 'completed' and old.status is distinct from 'completed' and new.host_id is not null then
    foreach who in array array[new.guest_id, new.host_id] loop
      peer := case when who = new.guest_id then new.host_id else new.guest_id end;
      if not exists (
        select 1 from public.bonus_ledger x join public.bookings b on b.id::text = x.ref
        where x.user_id = who and x.kind = 'trip' and x.created_at > now() - interval '30 days'
          and (b.guest_id = peer or b.host_id = peer)
      ) then
        perform public.bonus_award(who, 'trip', new.id::text, 10, 'Поездка состоялась', false);
      end if;
    end loop;
  elsif new.status = 'cancelled' and old.status = 'completed' then
    for got in select user_id, amount from public.bonus_ledger where kind = 'trip' and ref = new.id::text loop
      perform public.bonus_take(got.user_id, got.amount, 'revoke', 'trip:' || new.id, 'Поездка отменена поддержкой — баллы за неё списаны');
    end loop;
  end if;
  return null;
end $$;

-- Проверка
select
  has_function_privilege('authenticated', 'public.my_delete_block()', 'execute') as user_can,                                  -- ждём true
  has_function_privilege('anon', 'public.my_delete_block()', 'execute') as anon_can,                                           -- ждём false
  pg_get_functiondef('public.delete_my_account()'::regprocedure) like '%my_delete_block%' as delete_ok,                         -- ждём true
  pg_get_functiondef('public.bonus_on_booking()'::regprocedure) like '%баллы за неё списаны%' as bonus_ok;                      -- ждём true
