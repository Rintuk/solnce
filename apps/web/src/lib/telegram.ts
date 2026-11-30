import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/** Данные, которые Telegram Login Widget передаёт после входа */
export interface TelegramAuthData {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
  hash: string;
}

/** Данные входа старше суток не принимаем (защита от повторного использования) */
export const TELEGRAM_AUTH_MAX_AGE_SEC = 24 * 60 * 60;

/**
 * Проверка подписи по документации Telegram (core.telegram.org/widgets/login):
 * secret = SHA256(bot_token); hash = HMAC_SHA256(data_check_string, secret),
 * data_check_string — поля кроме hash, отсортированные по имени, «ключ=значение» через \n.
 */
export function verifyTelegramAuth(
  data: Record<string, unknown>,
  botToken: string,
  nowSec = Math.floor(Date.now() / 1000),
): { ok: true; user: TelegramAuthData } | { ok: false; reason: string } {
  const hash = typeof data.hash === 'string' ? data.hash : '';
  if (!hash || !/^[a-f0-9]{64}$/.test(hash)) return { ok: false, reason: 'Нет подписи Telegram' };

  const checkString = Object.keys(data)
    .filter((k) => k !== 'hash' && data[k] !== undefined && data[k] !== null)
    .sort()
    .map((k) => `${k}=${data[k]}`)
    .join('\n');

  const secret = createHash('sha256').update(botToken).digest();
  const expected = createHmac('sha256', secret).update(checkString).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(hash, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: 'Подпись Telegram не совпала' };

  const authDate = Number(data.auth_date);
  if (!Number.isFinite(authDate) || nowSec - authDate > TELEGRAM_AUTH_MAX_AGE_SEC) return { ok: false, reason: 'Данные входа устарели — войдите ещё раз' };
  // Дата из будущего — подделка или сбитые часы; допускаем 5 минут расхождения
  if (authDate - nowSec > 5 * 60) return { ok: false, reason: 'Неверное время входа — проверьте дату и время на устройстве' };

  const id = Number(data.id);
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false, reason: 'Неверный ID пользователя Telegram' };

  return {
    ok: true,
    user: {
      id,
      first_name: data.first_name as string | undefined,
      last_name: data.last_name as string | undefined,
      username: data.username as string | undefined,
      photo_url: data.photo_url as string | undefined,
      auth_date: authDate,
      hash,
    },
  };
}

/**
 * У аккаунтов Telegram нет почты, а Supabase хранит пользователей по почте.
 * Используем служебный адрес на зарезервированном домене .invalid — письма на него никогда не уходят.
 */
export function telegramServiceEmail(id: number): string {
  return `tg${id}@telegram.invalid`;
}
