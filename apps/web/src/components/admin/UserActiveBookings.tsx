'use client';

import { useEffect, useState } from 'react';
import { formatRange, plural } from '@solnce/api-client';
import { sb } from '@/lib/db';

interface Row {
  id: string;
  status: 'pending' | 'confirmed';
  check_in: string;
  check_out: string;
  guest_id: string;
  guest_name: string | null;
  listing_title: string | null;
}

/** Перед удалением пользователя: какие его брони ещё действуют и что с ними будет (миграция 059) */
export function UserActiveBookings({ userId }: { userId: string }) {
  const [rows, setRows] = useState<Row[] | 'error' | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const c = sb();
    if (!c) return;
    let alive = true;
    void c
      .from('bookings')
      .select('id, status, check_in, check_out, guest_id, guest_name, listing_title')
      .or(`guest_id.eq.${userId},host_id.eq.${userId}`)
      .in('status', ['pending', 'confirmed'])
      .gt('check_out', today)
      .order('check_in')
      .then(({ data, error }) => alive && setRows(error ? 'error' : ((data ?? []) as Row[])));
    return () => {
      alive = false;
    };
  }, [userId, today]);

  if (!sb()) return null;
  if (rows === null) return <p className="mt-1 text-xs text-muted">Проверяем брони…</p>;
  if (rows === 'error') return <p className="mt-1 text-xs font-semibold text-coral-text">Не удалось проверить брони — у человека могут быть действующие.</p>;
  if (!rows.length) return <p className="mt-1 text-xs text-muted">Действующих броней и запросов нет.</p>;

  /** Гость уже живёт у удаляемого хозяина — такая бронь остаётся */
  const stays = (r: Row) => r.guest_id !== userId && r.status === 'confirmed' && r.check_in <= today;
  const kept = rows.filter(stays).length;
  return (
    <div role="alert" className="mt-2 rounded-xl border border-coral/40 p-2.5 text-xs">
      <p className="text-sm font-semibold text-coral-text">
        Внимание: {rows.length} {plural(rows.length, ['действующая бронь или запрос', 'действующие брони или запросы', 'действующих броней или запросов'])}
      </p>
      <ul className="mt-1 space-y-0.5">
        {rows.slice(0, 5).map((r) => (
          <li key={r.id} className="break-words">
            {r.listing_title || 'Жильё'} · {formatRange(r.check_in, r.check_out)} · {r.guest_id === userId ? 'бронировал сам' : `гость ${r.guest_name || '—'}`}
            {r.status === 'pending' ? ' · запрос' : r.check_in <= today ? ' · живёт сейчас' : ' · подтверждена'}
          </li>
        ))}
        {rows.length > 5 && <li>и ещё {rows.length - 5}</li>}
      </ul>
      {rows.length > kept && <p className="mt-1.5">Они отменятся, вторая сторона получит уведомление.</p>}
      {kept > 0 && <p className="mt-1.5">{rows.length > kept ? 'Кроме тех, кто уже живёт: их' : 'Гость уже живёт: его'} бронь останется, гость узнает, что аккаунта хозяина больше нет.</p>}
    </div>
  );
}
