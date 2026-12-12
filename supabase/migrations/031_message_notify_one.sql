-- 031: одно уведомление на диалог, а не на каждое сообщение.
-- Пока уведомление о диалоге не прочитано, новые сообщения обновляют его: «3 новых сообщения» и текст последнего,
-- оно поднимается наверх. Пуш — не чаще раза в 3 минуты; на телефоне он заменяет прошлый (тот же тег), а не копится.
-- Открыл чат — уведомление гасит сайт (read_at), следующее сообщение создаст новое.

create or replace function public.messages_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  to_user uuid := case when new.sender_id = new.guest_id then new.host_id else new.guest_id end;
  v_url text := '/messages?c=' || new.listing_id || '~' || new.guest_id;
  who text;
  prev record;
  n int;
begin
  select nullif(full_name, '') into who from public.profiles where id = new.sender_id;
  select id, created_at, body into prev from public.notifications
   where user_id = to_user and kind = 'message' and url = v_url and read_at is null
   order by created_at desc limit 1;
  if found then
    -- счётчик живёт в тексте: «3 новых сообщения · …»; было одно сообщение — станет 2
    n := coalesce((substring(prev.body from '^(\d+) нов'))::int, 1) + 1;
    update public.notifications
       set title = coalesce(who, 'Новое сообщение'),
           body = left(n || ' ' || case when n % 10 = 1 and n % 100 <> 11 then 'новое сообщение'
                                        when n % 10 between 2 and 4 and n % 100 not between 12 and 14 then 'новых сообщения'
                                        else 'новых сообщений' end || ' · ' || new.body, 400),
           created_at = now(),
           pushed_at = case when prev.created_at < now() - interval '3 minutes' then null else pushed_at end
     where id = prev.id;
    if prev.created_at < now() - interval '3 minutes' and exists (select 1 from public.push_subscriptions where user_id = to_user) then
      perform net.http_post(
        url := 'https://cxnehxuiinaswqgjvqwm.supabase.co/functions/v1/push-send',
        body := jsonb_build_object('id', prev.id),
        headers := '{"Content-Type": "application/json"}'::jsonb
      );
    end if;
    return new;
  end if;
  perform public.notify(to_user, 'message', coalesce(who, 'Новое сообщение'), left(new.body, 140), v_url, new.listing_id, null);
  return new;
exception when others then
  return new;
end $$;

-- Уборка: из старых непрочитанных уведомлений о сообщениях оставляем по одному на диалог (самое свежее)
update public.notifications n set read_at = now()
 where n.kind = 'message' and n.read_at is null
   and exists (select 1 from public.notifications m
                where m.user_id = n.user_id and m.kind = 'message' and m.url = n.url and m.read_at is null
                  and (m.created_at, m.id) > (n.created_at, n.id));
