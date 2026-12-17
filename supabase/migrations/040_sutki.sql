-- 040: в уведомлениях Радара «сом/ночь» → «сом/сутки» (во всём проекте цена — за сутки).
-- Меняем только этот текст внутри функции listings_notify (из 012), остальное в ней не трогаем.
do $$
declare def text := pg_get_functiondef('public.listings_notify()'::regprocedure);
begin
  if position('сом/ночь' in def) > 0 then
    execute replace(def, 'сом/ночь', 'сом/сутки');
  end if;
end $$;

select position('сом/ночь' in pg_get_functiondef('public.listings_notify()'::regprocedure)) = 0 as night_gone,
       position('сом/сутки' in pg_get_functiondef('public.listings_notify()'::regprocedure)) > 0 as sutki_in;
