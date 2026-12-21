'use client';

import { PageTitle } from '@/components/PageTitle';
import Link from 'next/link';
import { useState } from 'react';
import { bookingRoomLabel, formatPrice, formatRange, getProperty, guestsLabel } from '@solnce/api-client';
import type { Booking, BookingStatus } from '@solnce/types';
import { Icon } from '@/components/Icon';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { Kapi } from '@/components/kapi/Kapi';
import { useApp } from '@/lib/store';
import { useAuth } from '@/lib/auth';
import { chatId, useChats } from '@/lib/chats';
import { routes } from '@/lib/routes';
import { canWrite, useReviewTasks } from '@/lib/reviews';
import { Stars } from '@/components/reviews/Reviews';
import { AfterPause } from '@/components/AfterPause';
import { BookingPhone } from '@/components/BookingPhone';
import { BookingPlace } from '@/components/BookingPlace';
import { PromoCards } from '@/components/coupons/PromoCards';

const STATUS: Record<BookingStatus, { label: string; cls: string }> = {
  pending: { label: 'Ждёт подтверждения хозяина', cls: 'bg-sand-soft text-ink' },
  confirmed: { label: '✓ Бронь подтверждена', cls: 'bg-teal-soft text-teal-text' },
  cancelled: { label: 'Отменено', cls: 'bg-coral-soft text-coral-text' },
  completed: { label: 'Поездка завершена', cls: 'bg-cream text-muted' },
};

/** Мои поездки: только запросы на бронь этого гостя */
export default function TripsPage() {
  const { bookings, ready } = useApp();
  const { signedIn, profile, loading } = useAuth();
  const me = profile?.id;
  const { tasks } = useReviewTasks();
  const { chats } = useChats();
  const mine = bookings.filter((b) => me && b.guestId === me).sort((a, b) => b.checkIn.localeCompare(a.checkIn));
  const active = mine.filter((b) => b.status !== 'cancelled');
  const cancelled = mine.filter((b) => b.status === 'cancelled');

  const card = (b: Booking) => {
    const bp = getProperty(b.propertyId);
    // хозяин удалил объявление — показываем, каким оно было при бронировании (миграция 051)
    const chat = me && b.propertyId ? chats[chatId(b.propertyId, me)] : undefined;
    return (
      <li key={b.id} className="flex gap-4 rounded-card bg-white p-4 shadow-soft">
        <PropertyPhoto src={bp?.images?.[0] ?? b.listingPhoto} tone={bp?.photos[0]} variant={2} className={`h-20 w-24 shrink-0 rounded-xl ${bp ? '' : 'opacity-70 grayscale'}`} />
        <div className="min-w-0 flex-1">
          {bp ? (
            <Link href={routes.property(bp.id)} className="font-display font-semibold hover:underline">
              {bp.title}
            </Link>
          ) : (
            <>
              <p className="font-display font-semibold">{[b.listingTitle, b.listingCity].filter(Boolean).join(', ') || 'Жильё'}</p>
              <p className="text-xs font-semibold text-muted">Хозяин снял объявление</p>
            </>
          )}
          <p className="text-sm text-muted">
            {formatRange(b.checkIn, b.checkOut)} · {[bookingRoomLabel(b), guestsLabel(b.guests.adults, b.guests.children)].filter(Boolean).join(' · ')}
          </p>
          <p className="text-sm text-muted">≈ {formatPrice(b.total)} · оплата хозяину</p>
          <p className={`mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[b.status].cls}`}>{statusLabel(b)}</p>
          {b.status === 'pending' && <p className="mt-1 text-xs text-muted">Договоритесь в чате — после этого хозяин подтвердит бронь.</p>}
          {b.status === 'confirmed' && (
            <>
              <p className="mt-1 text-xs text-muted">Оплата — напрямую хозяину, как договоритесь.</p>
              <BookingPhone bookingId={b.id} who="хозяина" />
              <BookingPlace bookingId={b.id} />
            </>
          )}
          <TripCancel b={b} />
          {b.status === 'cancelled' && b.cancelledBy !== 'guest' && (
            <p className="mt-1 text-xs text-muted">
              {bp ? 'Не договорились — посмотрите' : 'Посмотрите'}{' '}
              <Link href="/" className="font-semibold text-teal-text underline underline-offset-2">
                другие варианты
              </Link>
              .
            </p>
          )}
          {(() => {
            const t = tasks.find((x) => x.booking_id === b.id);
            if (!t) return null;
            if (!bp && t.my_rating == null) return null; // объявления нет — оценивать уже нечего
            if (t.my_rating != null)
              return (
                <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
                  Твоя оценка: <Stars value={t.my_rating} size={14} />
                </p>
              );
            return canWrite(t) ? (
              <Link href={`/reviews?b=${encodeURIComponent(b.id)}`} className="btn-3d mt-3 flex h-10 w-fit items-center gap-1.5 rounded-btn bg-coral px-4 text-sm font-semibold text-white">
                <Icon name="star" size={16} filled /> Оценить поездку
              </Link>
            ) : null;
          })()}
          {bp && me && b.status !== 'cancelled' && (
            <Link href={routes.chat(chatId(bp.id, me), bp.id)} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-text">
              <Icon name="chat" size={16} /> Чат с хозяином
            </Link>
          )}
          {!bp && chat && (
            <Link href={routes.chat(chat.id)} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-text">
              <Icon name="chat" size={16} /> Переписка с хозяином
            </Link>
          )}
        </div>
      </li>
    );
  };

  if (loading || !ready) return <div className="mx-auto mt-10 h-40 max-w-[760px] animate-pulse rounded-card bg-white/60" aria-label="Загружаем" />;

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 md:px-8">
      <PageTitle icon="suitcase" tone="teal">Мои поездки</PageTitle>

      {!signedIn ? (
        <Empty title="Поездки хранятся в аккаунте" text="Войди — и здесь появятся твои запросы на бронь и подтверждённые поездки.">
          <Link href="/login?next=/trips" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
            Войти или зарегистрироваться
          </Link>
        </Empty>
      ) : mine.length === 0 ? (
        <Empty title="Поездок пока нет" text="Выбери жильё и отправь хозяину запрос на бронь — он появится здесь.">
          <Link href="/" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
            Найти жильё
          </Link>
        </Empty>
      ) : (
        active.length > 0 && <ul className="mt-6 grid gap-4 md:grid-cols-2">{active.map(card)}</ul>
      )}
      {cancelled.length > 0 && (
        <details className="mt-6" open={active.length === 0}>
          <summary className="cursor-pointer text-sm font-semibold text-muted">Отменённые · {cancelled.length}</summary>
          <ul className="mt-3 grid gap-4 md:grid-cols-2">{cancelled.map(card)}</ul>
        </details>
      )}
      {(() => {
        // скидки партнёров рядом с ближайшей подтверждённой поездкой
        const today = new Date().toISOString().slice(0, 10);
        const next = [...mine].reverse().find((b) => b.status === 'confirmed' && b.checkOut >= today);
        const city = next ? getProperty(next.propertyId)?.city : undefined;
        return city ? (
          <div className="mt-8">
            <PromoCards city={city} title={`Скидки рядом: ${city}`} />
          </div>
        ) : null;
      })()}
    </div>
  );
}

/** Подпись статуса с учётом того, кто отменил */
function statusLabel(b: Booking): string {
  if (b.status === 'confirmed' && b.cancelRequestedAt) return 'Ждём, когда хозяин подтвердит отмену';
  if (b.status !== 'cancelled') return STATUS[b.status].label;
  if (b.cancelledBy === 'guest') return b.cancelRequestedAt ? 'Отменено по вашей просьбе' : 'Вы отозвали запрос';
  return 'Хозяин отменил бронь';
}

/**
 * Отмена гостем. Запрос не подтверждён — отзывается сразу.
 * Бронь подтверждена — только просьба: отменится, когда хозяин подтвердит (до этого даты за гостем).
 */
function TripCancel({ b }: { b: Booking }) {
  const { cancelBooking } = useApp();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = b.checkOut > today;
  const run = async (action: 'withdraw' | 'ask' | 'takeBack') => {
    setBusy(true);
    setErr(null);
    const e = await cancelBooking(b.id, action, reason);
    setBusy(false);
    if (e) setErr(e);
    else setOpen(false);
  };
  const error = err && <p role="alert" className="mt-2 text-xs font-semibold text-coral-text">{err}</p>;

  if (b.status === 'confirmed' && b.cancelRequestedAt)
    return (
      <div className="mt-2 rounded-btn bg-sand-soft p-3 text-sm">
        <p>Бронь отменится, когда хозяин подтвердит. До этого даты остаются за вами.</p>
        {b.cancelReason && <p className="mt-1 text-xs text-muted">Ваша причина: «{b.cancelReason}»</p>}
        <button type="button" disabled={busy} onClick={() => void run('takeBack')} className="mt-2 h-9 text-sm font-semibold text-teal-text underline underline-offset-2 disabled:opacity-50">
          Не отменять — оставить бронь
        </button>
        {error}
      </div>
    );

  const canWithdraw = b.status === 'pending';
  const canAsk = b.status === 'confirmed' && upcoming;
  if (!canWithdraw && !canAsk) return null;

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 block h-9 text-sm font-semibold text-muted underline underline-offset-2 hover:text-coral-text">
        {canWithdraw ? 'Отозвать запрос' : 'Отменить бронь'}
      </button>
    );

  return (
    <div role="alertdialog" aria-label={canWithdraw ? 'Отозвать запрос' : 'Отменить бронь'} className="mt-2 rounded-btn bg-coral-soft p-3">
      <p className="text-sm font-semibold">{canWithdraw ? 'Отозвать запрос?' : 'Попросить хозяина отменить бронь?'}</p>
      <p className="mt-0.5 text-xs text-ink/80">
        {canWithdraw
          ? 'Хозяин ещё не подтвердил — запрос отменится сразу, хозяин увидит это.'
          : 'Бронь отменится, когда хозяин подтвердит. Если вы уже платили — о возврате договоритесь с хозяином в чате.'}
      </p>
      {canAsk && (
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value.slice(0, 300))}
          rows={2}
          placeholder="Причина (необязательно): например, изменились планы"
          className="mt-2 w-full resize-none rounded-btn border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal"
        />
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(canWithdraw ? 'withdraw' : 'ask')}
          className="btn-3d-danger h-10 rounded-btn bg-coral-text px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          {canWithdraw ? 'Да, отозвать' : 'Попросить отменить'}
        </button>
        <button type="button" onClick={() => (setOpen(false), setErr(null))} className="btn-3d-light h-10 rounded-btn border border-line bg-white px-4 text-sm font-semibold">
          Назад
        </button>
      </div>
      {error}
    </div>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <AfterPause ms={700}>
      <div className="mt-6 flex flex-col items-center rounded-card bg-white p-8 text-center shadow-soft">
        <Kapi pose="happy" height={140} className="h-[140px] w-auto" />
        <p className="mt-4 font-display text-2xl font-bold">{title}</p>
        <p className="mt-2 max-w-sm text-muted">{text}</p>
        {children}
      </div>
    </AfterPause>
  );
}
