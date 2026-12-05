// Вход через Telegram для статического сайта (Cloudflare Pages).
// Браузер присылает данные Telegram Login Widget → функция проверяет подпись токеном бота,
// создаёт или находит пользователя и возвращает одноразовый token_hash.
// Сайт подтверждает его сам: supabase.auth.verifyOtp({ token_hash, type: 'email' }).
//
// Секрет: TELEGRAM_BOT_TOKEN (Supabase → Edge Functions → Secrets). SUPABASE_URL и
// SUPABASE_SERVICE_ROLE_KEY Supabase подставляет сам. Разрешённые сайты — ALLOWED_ORIGINS
// (для локальной проверки добавьте туда http://localhost:3100 в секретах, в коде его нет).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const ALLOWED = (Deno.env.get('ALLOWED_ORIGINS') ?? 'https://solnce.pages.dev,https://rintuk.github.io')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const MAX_AGE_SEC = 24 * 60 * 60;

function cors(origin: string | null): Record<string, string> {
  const ok = origin && ALLOWED.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin! : ALLOWED[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    Vary: 'Origin',
  };
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Подпись по core.telegram.org/widgets/login: HMAC_SHA256(data_check_string, SHA256(bot_token)) */
async function verify(data: Record<string, unknown>, botToken: string) {
  const hash = typeof data.hash === 'string' ? data.hash : '';
  if (!/^[a-f0-9]{64}$/.test(hash)) return { ok: false as const, reason: 'Нет подписи Telegram' };
  const check = Object.keys(data)
    .filter((k) => k !== 'hash' && data[k] !== undefined && data[k] !== null)
    .sort()
    .map((k) => `${k}=${data[k]}`)
    .join('\n');
  const enc = new TextEncoder();
  const secret = await crypto.subtle.digest('SHA-256', enc.encode(botToken));
  const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = hex(await crypto.subtle.sign('HMAC', key, enc.encode(check)));
  // сравнение без утечки по времени
  let diff = expected.length ^ hash.length;
  for (let i = 0; i < Math.min(expected.length, hash.length); i++) diff |= expected.charCodeAt(i) ^ hash.charCodeAt(i);
  if (diff !== 0) return { ok: false as const, reason: 'Подпись Telegram не совпала' };

  const now = Math.floor(Date.now() / 1000);
  const authDate = Number(data.auth_date);
  if (!Number.isFinite(authDate) || now - authDate > MAX_AGE_SEC) return { ok: false as const, reason: 'Данные входа устарели — войдите ещё раз' };
  if (authDate - now > 5 * 60) return { ok: false as const, reason: 'Неверное время входа — проверьте дату и время на устройстве' };
  const id = Number(data.id);
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false as const, reason: 'Неверный ID пользователя Telegram' };
  return {
    ok: true as const,
    user: { id, first_name: data.first_name as string | undefined, last_name: data.last_name as string | undefined, username: data.username as string | undefined, photo_url: data.photo_url as string | undefined },
  };
}

Deno.serve(async (req) => {
  const headers = { ...cors(req.headers.get('origin')), 'Content-Type': 'application/json' };
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'Метод не поддерживается' }), { status: 405, headers });

  const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
  const url = Deno.env.get('SUPABASE_URL');
  // старый ключ service_role или новый секретный ключ (sb_secret_…) — Supabase подставляет сам
  let serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceKey) {
    try {
      const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
      serviceKey = keys.default ?? Object.values(keys)[0];
    } catch {
      /* нет новых ключей */
    }
  }
  if (!botToken || !url || !serviceKey) return new Response(JSON.stringify({ error: 'Вход через Telegram ещё не настроен' }), { status: 503, headers });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Неверный запрос' }), { status: 400, headers });
  }

  const check = await verify(body, botToken);
  if (!check.ok) return new Response(JSON.stringify({ error: check.reason }), { status: 401, headers });
  const tg = check.user;

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const email = `tg${tg.id}@telegram.invalid`;
  const fullName = [tg.first_name, tg.last_name].filter(Boolean).join(' ');

  // generateLink сам создаёт пользователя при первом входе (профиль создаст триггер handle_new_user)
  const { data: link, error } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email,
    options: { data: { provider: 'telegram', telegram_id: String(tg.id), telegram_username: tg.username ?? null, full_name: fullName, avatar_url: tg.photo_url ?? null } },
  });
  if (error || !link?.properties?.hashed_token) {
    console.error('generateLink:', error?.message);
    return new Response(JSON.stringify({ error: 'Не удалось войти через Telegram. Попробуйте ещё раз' }), { status: 500, headers });
  }

  if (link.user?.id) {
    await admin
      .from('profiles')
      .update({ telegram_id: tg.id, auth_provider: 'telegram', telegram_username: tg.username ?? null, ...(tg.photo_url ? { avatar_url: tg.photo_url } : {}) })
      .eq('id', link.user.id);
  }

  return new Response(JSON.stringify({ token_hash: link.properties.hashed_token }), { headers });
});
