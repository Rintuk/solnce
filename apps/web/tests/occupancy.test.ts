// Шахматка хозяина: занятость по ночам и закрытие номеров на одну ночь.
// Запуск: npm test (в apps/web)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nightsFrom, roomCell, setClosedOn, shiftDate, todaySummary, wholeCell } from '../src/lib/occupancy.ts';

const bk = (o: Record<string, unknown>) => ({ id: 'b', propertyId: 'p', guests: { adults: 2, children: 0, pets: 0 }, total: 0, ...o }) as never;
const room = { id: 'r1', name: 'Стандарт', kind: 'room', count: 10, guests: 2, price: 3000, images: [], closures: [{ id: 'c', from: '2026-12-20', to: '2026-12-24', units: 2 }] } as never;

test('даты: сдвиг через месяц и год, ночи подряд', () => {
  assert.equal(shiftDate('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftDate('2026-03-01', -1), '2026-02-28');
  assert.deepEqual(nightsFrom('2026-12-30', 3), ['2026-12-30', '2026-12-31', '2027-01-01']);
});

test('объект целиком: выезд — не ночь, бронь важнее закрытия, запрос виден', () => {
  const bs = [bk({ checkIn: '2026-12-20', checkOut: '2026-12-22', status: 'confirmed' }), bk({ id: 'q', checkIn: '2026-12-25', checkOut: '2026-12-26', status: 'pending' })];
  const l = { id: 'p', blockedDates: ['2026-12-21', '2026-12-23'] };
  assert.equal(wholeCell(l, bs, '2026-12-20').kind, 'booked');
  assert.equal(wholeCell(l, bs, '2026-12-21').kind, 'booked');
  assert.equal(wholeCell(l, bs, '2026-12-22').kind, 'free');
  assert.equal(wholeCell(l, bs, '2026-12-23').kind, 'closed');
  assert.equal(wholeCell(l, bs, '2026-12-25').kind, 'request');
  assert.equal(wholeCell(l, [bk({ checkIn: '2026-12-20', checkOut: '2026-12-22', status: 'cancelled' })], '2026-12-20').kind, 'free');
});

test('номера: свободно = всего − брони − закрытые; запросы отдельно', () => {
  const bs = [
    bk({ roomId: 'r1', units: 3, checkIn: '2026-12-21', checkOut: '2026-12-23', status: 'confirmed' }),
    bk({ roomId: 'r1', units: 1, checkIn: '2026-12-21', checkOut: '2026-12-22', status: 'pending' }),
    bk({ roomId: 'r2', units: 5, checkIn: '2026-12-21', checkOut: '2026-12-22', status: 'confirmed' }),
  ];
  assert.deepEqual(roomCell('p', room, bs, '2026-12-21'), { count: 10, booked: 3, closed: 2, requested: 1, free: 5 });
  assert.equal(roomCell('p', room, bs, '2026-12-25').free, 10);
});

test('закрыть на одну ночь: длинное закрытие режется, соседние ночи не меняются', () => {
  const next = setClosedOn((room as { closures: never[] }).closures, '2026-12-22', 5);
  const on = (d: string) => next.reduce((s, c) => (c.from <= d && d <= c.to ? s + c.units : s), 0);
  assert.equal(on('2026-12-21'), 2);
  assert.equal(on('2026-12-22'), 5);
  assert.equal(on('2026-12-24'), 2);
  assert.equal(on('2026-12-25'), 0);
  const opened = setClosedOn(next, '2026-12-22', 0);
  assert.equal(opened.reduce((s, c) => (c.from <= '2026-12-22' && '2026-12-22' <= c.to ? s + c.units : s), 0), 0);
  assert.equal(setClosedOn([], '2026-12-22', 0).length, 0);
});

test('сегодня: заезды, выезды, живут, ждут ответа — только свои объекты', () => {
  const bs = [
    bk({ id: 'a', checkIn: '2026-12-18', checkOut: '2026-12-20', status: 'confirmed' }),
    bk({ id: 'b', checkIn: '2026-12-15', checkOut: '2026-12-18', status: 'completed' }),
    bk({ id: 'c', checkIn: '2026-12-25', checkOut: '2026-12-27', status: 'pending' }),
    bk({ id: 'd', propertyId: 'x', checkIn: '2026-12-18', checkOut: '2026-12-19', status: 'confirmed' }),
  ];
  const s = todaySummary(bs, new Set(['p']), '2026-12-18');
  assert.deepEqual([s.arrivals.length, s.departures.length, s.staying.length, s.pending.length], [1, 1, 1, 1]);
});

test('короткое название в шахматке — без расположения', async () => {
  const { shortTitle } = await import('../src/lib/occupancy.ts');
  assert.equal(shortTitle('ТЕСТ Пансионат «У Капи» на первой линии · Чолпон-Ата'), 'ТЕСТ Пансионат «У Капи»');
  assert.equal(shortTitle('Хостел «Номад» у Ошского базара'), 'Хостел «Номад»');
  assert.equal(shortTitle('Дом у озера · Бостери'), 'Дом у озера');
  assert.equal(shortTitle('Квартира в центре, 2 комнаты'), 'Квартира в центре');
  assert.equal(shortTitle('  '), 'Без названия');
});
