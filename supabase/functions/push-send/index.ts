// Рассылка пушей (Web Push) на устройства, где установлено приложение «Солнце и Море».
// Зовёт сама база (триггер notifications_push через pg_net) с телом { id: <уведомление> }.
// Функция берёт уведомление из базы, шлёт его на все устройства пользователя и отмечает pushed_at.
// Повторный вызов с тем же id ничего не шлёт — поэтому секрет для вызова не нужен (Verify JWT выкл).
//
// Секреты (Supabase → Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
// VAPID_SUBJECT (адрес сайта https://solnce.pages.dev или mailto:почта-поддержки). SUPABASE_URL и ключ сервиса Supabase подставляет сам.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import webpush from 'npm:web-push@3.6.7';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function serviceKey(): string | undefined {
  const k = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (k) return k;
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    return keys.default ?? (Object.values(keys)[0] as string | undefined);
  } catch {
    return undefined;
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  const pub = Deno.env.get('VAPID_PUBLIC_KEY');
  const priv = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT') ?? 'https://solnce.pages.dev';
  const url = Deno.env.get('SUPABASE_URL');
  const key = serviceKey();
  if (!pub || !priv || !url || !key) return json(500, { error: 'Нет ключей VAPID или ключа сервиса' });

  let id = '';
  try {
    id = String((await req.json())?.id ?? '');
  } catch {
    /* пустое тело */
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json(400, { error: 'Нет id уведомления' });

  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // забираем уведомление «один раз»: pushed_at ставим сразу, повтор ничего не найдёт
  const { data: n } = await db
    .from('notifications')
    .update({ pushed_at: new Date().toISOString() })
    .eq('id', id)
    .is('pushed_at', null)
    .select('id, user_id, kind, title, body, url')
    .maybeSingle();
  if (!n) return json(200, { sent: 0, skipped: 'уже отправлено или нет такого' });

  const { data: subs } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', n.user_id);
  if (!subs?.length) return json(200, { sent: 0 });

  webpush.setVapidDetails(subject, pub, priv);
  const payload = JSON.stringify({ id: n.id, title: n.title, body: n.body, url: n.url, tag: `${n.kind}:${n.url}` });
  let sent = 0;
  const dead: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24, urgency: 'high' });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // устройство отписалось или приложение удалено — убираем
        if (code === 404 || code === 410) dead.push(s.id);
        else console.warn('push failed', code, (e as Error).message);
      }
    }),
  );
  if (dead.length) await db.from('push_subscriptions').delete().in('id', dead);
  return json(200, { sent, removed: dead.length });
});
