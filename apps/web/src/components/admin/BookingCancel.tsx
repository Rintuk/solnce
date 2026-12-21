'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatPrice, formatRange } from '@solnce/api-client';
import type { BookingStatus } from '@solnce/types';
import { fetchNames, sb } from '@/lib/db';
import type { Ticket } from '@/lib/support';

interface Row {
  id: string;
  status: BookingStatus;
  check_in: string;
  check_out: string;
  total: number;
  guest_id: string;
  host_id: string | null;
  guest_name: string | null;
  listing_title: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
}
const COLS = 'id, status, check_in, check_out, total, guest_id, host_id, guest_name, listing_title, cancelled_by, cancel_reason';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const STATUS: Record<BookingStatus, string> = { pending: 'Ждёт подтверждения', confirmed: 'Подтверждена', completed: 'Завершена', cancelled: 'Отменена' };

/** Брони в обращении: указанная в нём и остальные действующие брони автора. Администратор может отменить (миграция 056) */
export function TicketBookings({ t }: { t: Ticket }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const linkedId = t.bookingId && UUID.test(t.bookingId) ? t.bookingId : null;

  const load = useCallback(async () => {
    const c = sb();
    if (!c) return;
    const [one, rest] = await Promise.all([
      linkedId ? c.from('bookings').select(COLS).eq('id', linkedId) : Promise.resolve({ data: [] }),
      c.from('bookings').select(COLS).or(`guest_id.eq.${t.userId},host_id.eq.${t.userId}`).neq('status', 'cancelled').order('check_in', { ascending: false }).limit(20),
    ]);
    const list = [...((one.data ?? []) as Row[]), ...((rest.data ?? []) as Row[]).filter((r) => r.id !== linkedId)];
    const people = await fetchNames(list.flatMap((r) => [r.guest_id, r.host_id ?? '']));
    setNames(people);
    setRows(list);
  }, [linkedId, t.userId]);
  useEffect(() => {
    void load();
  }, [load]);

  const linked = rows.find((r) => r.id === linkedId);
  const others = rows.filter((r) => r.id !== linkedId);
  if (!rows.length) return null;
  const card = (r: Row) => <BookingCard key={r.id} r={r} names={names} ticketId={t.id} onDone={load} />;
  return (
    <div className="mt-4 space-y-2">
      {linked && (
        <>
          <p className="text-[11px] uppercase tracking-wide text-[var(--adm-muted)]">Бронь из обращения</p>
          {card(linked)}
          {t.userId !== linked.guest_id && t.userId !== linked.host_id && (
            <p className="text-xs font-semibold text-coral-text">Автор обращения — не гость и не хозяин этой брони. Проверьте, прежде чем отменять.</p>
          )}
        </>
      )}
      {others.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs font-semibold text-[var(--adm-muted)] hover:text-[var(--adm-ink)]">
            {linked ? 'Другие брони' : 'Брони'} пользователя · {others.length}
          </summary>
          <div className="mt-2 space-y-2">{others.map(card)}</div>
        </details>
      )}
    </div>
  );
}

function BookingCard({ r, names, ticketId, onDone }: { r: Row; names: Record<string, string>; ticketId: string; onDone: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const cancel = async () => {
    const c = sb();
    if (!c || busy) return;
    setBusy(true);
    setErr(null);
    const { error } = await c.rpc('admin_cancel_booking', { p_booking: r.id, p_reason: reason.trim(), p_ticket: ticketId });
    if (error) {
      setErr(/[а-я]/i.test(error.message) ? error.message : 'Не получилось отменить — попробуйте ещё раз');
      setBusy(false);
      return;
    }
    await onDone();
    setBusy(false);
    setOpen(false);
  };

  return (
    <div className="rounded-xl border border-[var(--adm-line)] p-2.5">
      <p className="break-words font-medium">{r.listing_title || 'Жильё'}</p>
      <p className="text-xs text-[var(--adm-muted)]">
        {formatRange(r.check_in, r.check_out)} · ≈ {formatPrice(r.total)}
      </p>
      <p className="mt-1 text-xs">Гость: {names[r.guest_id] || r.guest_name || '—'}</p>
      <p className="text-xs">Хозяин: {(r.host_id && names[r.host_id]) || '—'}</p>
      <p className={`mt-1 text-xs font-semibold ${r.status === 'cancelled' ? 'text-coral-text' : ''}`}>
        {STATUS[r.status]}
        {r.status === 'cancelled' && r.cancelled_by === 'support' ? ' поддержкой' : ''}
      </p>
      {r.status === 'cancelled' && r.cancel_reason && <p className="mt-0.5 break-words text-xs text-[var(--adm-muted)]">«{r.cancel_reason}»</p>}

      {r.status !== 'cancelled' && !open && (
        <button type="button" onClick={() => setOpen(true)} className="mt-2 h-9 w-full rounded-full border border-coral/40 text-xs font-semibold text-coral-text hover:bg-coral-soft">
          Отменить бронь
        </button>
      )}
      {open && r.status !== 'cancelled' && (
        <div role="alertdialog" aria-label="Отменить бронь" className="mt-2 rounded-xl bg-coral-soft p-2.5">
          <p className="text-sm font-semibold">Отменить бронь?</p>
          <p className="mt-0.5 text-xs">Гость и хозяин получат уведомление с причиной. Оставить отзыв об этой поездке будет нельзя. Вернуть бронь нельзя.</p>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={300}
            aria-label="Причина отмены"
            placeholder="Причина: например, гость не приехал"
            className="mt-2 w-full resize-none rounded-xl border border-[var(--adm-line)] bg-[var(--adm-card)] px-3 py-2 text-sm outline-none"
          />
          {err && (
            <p role="alert" className="mt-1 text-xs font-semibold text-coral-text">
              {err}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={busy || reason.trim().length < 5} onClick={() => void cancel()} className="btn-3d-danger h-9 flex-1 whitespace-nowrap rounded-btn bg-coral-text px-3 text-xs font-semibold text-white disabled:opacity-60">
              {busy ? 'Отменяем…' : 'Да, отменить'}
            </button>
            <button type="button" disabled={busy} onClick={() => (setOpen(false), setErr(null))} className="h-9 rounded-btn border border-[var(--adm-line)] px-3 text-xs font-semibold">
              Назад
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
