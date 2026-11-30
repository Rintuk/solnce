// Проверки безопасности входа: подпись Telegram и адрес возврата после входа.
// Запуск: npm test (в apps/web)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { verifyTelegramAuth, telegramServiceEmail } from '../src/lib/telegram.ts';
import { safeNext } from '../src/lib/supabase/config.ts';

const TOKEN = '123456:TEST-token';
const NOW = 1_800_000_000;
function sign(d: Record<string, unknown>, token = TOKEN) {
  const s = Object.keys(d).sort().map((k) => `${k}=${d[k]}`).join('\n');
  return { ...d, hash: createHmac('sha256', createHash('sha256').update(token).digest()).update(s).digest('hex') };
}
const base = { id: 777, first_name: 'Айгуль', username: 'aigul', auth_date: NOW - 60 };

test('Telegram: верная подпись принимается', () => { const r = verifyTelegramAuth(sign(base), TOKEN, NOW); assert.equal(r.ok, true); });
test('Telegram: подпись другим ботом отклоняется', () => assert.equal(verifyTelegramAuth(sign(base, '999:other'), TOKEN, NOW).ok, false));
test('Telegram: подмена имени после подписи отклоняется', () => assert.equal(verifyTelegramAuth({ ...sign(base), first_name: 'Хакер' }, TOKEN, NOW).ok, false));
test('Telegram: подмена id отклоняется', () => assert.equal(verifyTelegramAuth({ ...sign(base), id: 1 }, TOKEN, NOW).ok, false));
test('Telegram: без hash / мусорный hash', () => { assert.equal(verifyTelegramAuth(base, TOKEN, NOW).ok, false); assert.equal(verifyTelegramAuth({ ...base, hash: 'zz' }, TOKEN, NOW).ok, false); });
test('Telegram: старше суток отклоняется', () => assert.equal(verifyTelegramAuth(sign({ ...base, auth_date: NOW - 86401 }), TOKEN, NOW).ok, false));
test('Telegram: дата из будущего отклоняется', () => assert.equal(verifyTelegramAuth(sign({ ...base, auth_date: NOW + 3600 }), TOKEN, NOW).ok, false));
test('Telegram: id не число отклоняется', () => assert.equal(verifyTelegramAuth(sign({ ...base, id: 'abc' }), TOKEN, NOW).ok, false));
test('Telegram: служебная почта', () => assert.equal(telegramServiceEmail(777), 'tg777@telegram.invalid'));

test('safeNext: внутренние пути проходят', () => { assert.equal(safeNext('/booking/x?checkIn=2026-12-10'), '/booking/x?checkIn=2026-12-10'); assert.equal(safeNext('/host'), '/host'); });
test('safeNext: внешние адреса не проходят', () => {
  for (const bad of ['https://evil.com', '//evil.com', '/' + String.fromCharCode(92) + 'evil.com', '/' + String.fromCharCode(92, 92) + 'evil.com', 'evil.com', '', null, undefined, 'javascript:alert(1)', '/\t/evil.com'])
    assert.equal(safeNext(bad as string), '/', String(bad));
});
