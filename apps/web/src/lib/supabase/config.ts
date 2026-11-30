/** Настройки Supabase из переменных окружения (см. apps/web/.env.example) */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** Подключён ли Supabase. Если нет — сайт работает в демо-режиме (вход имитируется) */
export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Номер бота Telegram (цифры до двоеточия в токене) — для окна входа Telegram */
export const TELEGRAM_BOT_ID = process.env.NEXT_PUBLIC_TELEGRAM_BOT_ID ?? '';

/**
 * Безопасный путь возврата после входа: только внутренние адреса сайта.
 * Отсекаем «//чужой.сайт», обратные слэши и управляющие символы (браузер выбрасывает
 * табуляцию и переводы строк, и «/<TAB>/evil.com» превратился бы в «//evil.com»).
 */
export function safeNext(next: string | null | undefined, fallback = '/'): string {
  if (typeof next !== 'string' || next.length > 2000) return fallback;
  if (/[\u0000-\u001F\u007F\\]/.test(next)) return fallback;
  if (!next.startsWith('/') || next.startsWith('//')) return fallback;
  try {
    const base = 'http://local.invalid';
    const u = new URL(next, base);
    if (u.origin !== base) return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
