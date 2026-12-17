// Бот Uplace: подтверждение номера телефона (миграция 039_phone_verify.sql).
//
// Путь человека:
//   сайт → кнопка «Подтвердить через Telegram» → эта функция (?go=<ключ>) перенаправляет
//   на t.me/<бот>?start=v_<ключ> → в боте «Поделиться номером» → Telegram присылает контакт
//   → номер записывается в профиль (phone + phone_verified_at), сайт видит это и идёт дальше.
//
// Номер берём только из кнопки «Поделиться номером» и только если контакт — сам отправитель
// (contact.user_id = from.id): так Telegram гарантирует, что номер принадлежит человеку.
//
// Настройка (один раз):
//   - Секреты: TELEGRAM_BOT_TOKEN (уже есть для входа через Telegram). SUPABASE_URL и
//     SUPABASE_SERVICE_ROLE_KEY Supabase подставляет сам.
//   - Verify JWT — выключить (Telegram и ссылка с сайта приходят без ключа Supabase).
//   - Открыть в браузере <адрес функции>?setup=1 — функция сама подключит себя к боту (webhook).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SELF_URL = `${SUPABASE_URL}/functions/v1/telegram-bot`;
const KEY_TTL_MS = 30 * 60 * 1000;

const db = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false, autoRefreshToken: false },
});

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Секрет webhook: Telegram присылает его в заголовке — чужие запросы отбрасываем */
async function webhookSecret(): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${TOKEN}:uplace-webhook`));
  return hex(h).slice(0, 48);
}

async function tg(method: string, body: Record<string, unknown>) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return r.json().catch(() => ({ ok: false }));
}

let botUsername = '';
async function username(): Promise<string> {
  if (!botUsername) {
    const me = await tg('getMe', {});
    botUsername = me?.result?.username ?? '';
  }
  return botUsername;
}

const say = (chat_id: number, text: string, reply_markup?: unknown) =>
  tg('sendMessage', { chat_id, text, parse_mode: 'HTML', ...(reply_markup ? { reply_markup } : {}) });

const SHARE_KEYBOARD = {
  keyboard: [[{ text: '📱 Поделиться номером', request_contact: true }]],
  resize_keyboard: true,
  one_time_keyboard: true,
};
const NO_KEYBOARD = { remove_keyboard: true };

/** Номер в одном виде: +996XXXXXXXXX */
const normalize = (raw: string) => '+' + raw.replace(/\D/g, '');

const fresh = (createdAt: string) => Date.now() - new Date(createdAt).getTime() < KEY_TTL_MS;

async function onStart(chatId: number, fromId: number, payload: string) {
  if (!payload.startsWith('v_')) {
    await say(chatId, 'Здравствуйте! Это бот <b>Uplace</b>.\n\nЧтобы подтвердить номер, нажмите «Подтвердить через Telegram» в профиле на сайте — я пришлю сюда кнопку.');
    return;
  }
  const token = payload.slice(2);
  const { data: row } = await db.from('phone_verifications').select('token, created_at').eq('token', token).maybeSingle();
  if (!row || !fresh(row.created_at)) {
    await say(chatId, 'Ссылка устарела. Вернитесь на сайт и нажмите «Подтвердить через Telegram» ещё раз.', NO_KEYBOARD);
    return;
  }
  await db.from('phone_verifications').update({ chat_id: fromId }).eq('token', token);
  await say(chatId, 'Подтвердим ваш номер для <b>Uplace</b>.\n\nНажмите кнопку <b>«📱 Поделиться номером»</b> внизу экрана.', SHARE_KEYBOARD);
}

async function onContact(chatId: number, fromId: number, contact: { phone_number?: string; user_id?: number }) {
  if (!contact.phone_number || contact.user_id !== fromId) {
    await say(chatId, 'Нужен именно ваш номер — нажмите кнопку «📱 Поделиться номером» внизу экрана.', SHARE_KEYBOARD);
    return;
  }
  const { data: row } = await db
    .from('phone_verifications')
    .select('token, user_id, created_at')
    .eq('chat_id', fromId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!row || !fresh(row.created_at)) {
    await say(chatId, 'Сначала нажмите «Подтвердить через Telegram» на сайте Uplace — потом поделитесь номером.', NO_KEYBOARD);
    return;
  }
  const phone = normalize(contact.phone_number);

  const { data: taken } = await db
    .from('profiles')
    .select('id')
    .eq('phone', phone)
    .not('phone_verified_at', 'is', null)
    .neq('id', row.user_id)
    .limit(1)
    .maybeSingle();
  if (taken) {
    await say(chatId, `Номер ${phone} уже подтверждён в другом аккаунте Uplace.\n\nВойдите в тот аккаунт или напишите в поддержку на сайте.`, NO_KEYBOARD);
    return;
  }

  const { error } = await db.from('profiles').update({ phone, phone_verified_at: new Date().toISOString() }).eq('id', row.user_id);
  if (error) {
    console.error('[telegram-bot] профиль:', error.message);
    await say(chatId, 'Не получилось сохранить номер. Попробуйте ещё раз через минуту.', NO_KEYBOARD);
    return;
  }
  await db.from('phone_verifications').delete().eq('user_id', row.user_id);
  await say(chatId, `✅ Готово! Номер <b>${phone}</b> подтверждён.\n\nВернитесь на сайт Uplace — можно писать хозяевам, бронировать и публиковать объявления.`, NO_KEYBOARD);
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // Ссылка с сайта: ?go=<ключ> → в бота с этим ключом
  const go = url.searchParams.get('go');
  if (req.method === 'GET' && go) {
    const name = await username();
    if (!name || !/^[a-f0-9]{24}$/.test(go)) return new Response('Бот недоступен', { status: 503 });
    return Response.redirect(`https://t.me/${name}?start=v_${go}`, 302);
  }

  // Подключить себя к боту (повторный вызов безопасен — адрес всегда этот же)
  if (req.method === 'GET' && url.searchParams.get('setup') === '1') {
    const r = await tg('setWebhook', { url: SELF_URL, secret_token: await webhookSecret(), allowed_updates: ['message'], drop_pending_updates: true });
    return Response.json({ ok: r?.ok === true, description: r?.description ?? '', bot: await username() });
  }

  if (req.method !== 'POST') return new Response('ok');
  if (req.headers.get('x-telegram-bot-api-secret-token') !== (await webhookSecret())) return new Response('forbidden', { status: 403 });

  try {
    const update = await req.json();
    const m = update?.message;
    const chatId: number | undefined = m?.chat?.id;
    const fromId: number | undefined = m?.from?.id;
    // только личные сообщения боту
    if (m && chatId && fromId && m.chat?.type === 'private') {
      if (m.contact) await onContact(chatId, fromId, m.contact);
      else if (typeof m.text === 'string' && m.text.startsWith('/start')) await onStart(chatId, fromId, m.text.slice(6).trim());
      else await say(chatId, 'Я помогаю подтвердить номер для Uplace. Нажмите «Подтвердить через Telegram» в профиле на сайте.');
    }
  } catch (e) {
    console.error('[telegram-bot]', e);
  }
  // Telegram ждёт 200, иначе будет повторять
  return new Response('ok');
});
