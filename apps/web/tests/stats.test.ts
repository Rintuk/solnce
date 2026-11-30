// Статистика хозяина и проверка дат из адреса. Запуск: npm test (в apps/web)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStats, deltaLabel } from '../src/lib/stats.ts';
import { cleanPath, isRealDate } from '../src/lib/routes.ts';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const daysAgo = (n: number) => new Date(NOW - n * 864e5).toISOString();

test('статистика считает только свои объявления и период', () => {
  const views = { mine: [daysAgo(1), daysAgo(2), daysAgo(10)], other: [daysAgo(1)] };
  const bookings = [
    { id: 'b1', propertyId: 'mine', checkIn: '2026-12-01', checkOut: '2026-12-03', guests: { adults: 2, children: 0, pets: 0 }, total: 1, status: 'confirmed' as const, createdAt: daysAgo(1) },
    { id: 'b2', propertyId: 'mine', checkIn: '2026-12-05', checkOut: '2026-12-06', guests: { adults: 1, children: 0, pets: 0 }, total: 1, status: 'pending' as const, createdAt: daysAgo(3) },
    { id: 'b3', propertyId: 'other', checkIn: '2026-12-05', checkOut: '2026-12-06', guests: { adults: 1, children: 0, pets: 0 }, total: 1, status: 'pending' as const, createdAt: daysAgo(1) },
  ];
  const s = computeStats(['mine'], views, bookings, '7d', [0], NOW);
  assert.equal(s.views, 2);
  assert.equal(s.requests, 2);
  assert.equal(s.responseRate, 50);
  assert.equal(s.guestRating, null);
  assert.equal(s.chart.length, 7);
  assert.equal(s.chart.reduce((a, c) => a + c.views, 0), 2);
  // прошлой недели просмотр (10 дней назад) — рост +100%
  assert.equal(s.viewsDelta, 100);
});

test('без запросов доля ответов — пусто, без прошлых просмотров — без роста', () => {
  const s = computeStats(['x'], {}, [], '30d', [4.8, 0], NOW);
  assert.equal(s.responseRate, null);
  assert.equal(s.viewsDelta, null);
  assert.equal(s.guestRating, 4.8);
  assert.equal(deltaLabel(null), undefined);
  assert.equal(deltaLabel(12), '▲ +12%');
  assert.equal(deltaLabel(-3, ''), '▼ −3');
});

test('даты из адреса: только настоящие', () => {
  assert.equal(isRealDate('2027-02-28'), true);
  assert.equal(isRealDate('2028-02-29'), true);
  assert.equal(isRealDate('2027-02-31'), false);
  assert.equal(isRealDate('2027-13-01'), false);
  assert.equal(isRealDate('27-01-01'), false);
});

test('адреса статической сборки со слешем на конце', () => {
  assert.equal(cleanPath('/login/'), '/login');
  assert.equal(cleanPath('/'), '/');
  assert.equal(cleanPath(null), '/');
});
