'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { BookingStatus } from '@solnce/types';
import { formatPrice, getProperty } from '@solnce/api-client';
import { chatId } from '@/lib/chats';
import { Icon, type IconName } from '@/components/Icon';
import { routes } from '@/lib/routes';
import { GuestRatingBadge, Stars } from '@/components/reviews/Reviews';
import type { GuestRating } from '@/lib/reviews';
import { BookingPhone } from '@/components/BookingPhone';

export interface RequestView {
  id: string;
  /** true — запрос гостя из приложения, false — тестовый */
  live: boolean;
  propertyId: string;
  /** id гостя — для чата с ним */
  guestId?: string;
  guestName: string;
  dates: string;
  guests: string;
  total: number;
  message?: string;
  flexDays?: number;
  status: BookingStatus;
  /** Наступил день заезда: подтверждённую бронь отменяют только по просьбе гостя (миграция 055) */
  started?: boolean;
  /** День выезда наступил или прошёл */
  ended?: boolean;
  /** Прошло не больше 14 дней после выезда — можно сообщить, что гость не приехал */
  canReport?: boolean;
  /** Название из брони и пометка — если объявление удалено */
  title?: string;
  gone?: boolean;
  /** Рейтинг гостя по отзывам других хозяев */
  guestRating?: GuestRating;
  /** Отзыв о госте: можно написать (todo) или уже поставлена оценка */
  review?: { todo: boolean; myRating: number | null };
  /** Гость просит отменить подтверждённую бронь */
  cancelRequestedAt?: string;
  cancelReason?: string;
  cancelledBy?: 'guest' | 'host' | 'support';
}

/** Карточка запроса: хозяин подтверждает бронь после договорённости или отменяет */
export function RequestCard({
  r,
  onConfirm,
  onCancel,
  onAcceptCancel,
  onKeep,
}: {
  r: RequestView;
  onConfirm: () => void;
  onCancel: () => void;
  /** Подтвердить отмену по просьбе гостя */
  onAcceptCancel?: () => void;
  /** Оставить бронь в силе (отклонить просьбу) */
  onKeep?: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const p = getProperty(r.propertyId);
  const chatHref = r.guestId ? routes.chat(chatId(r.propertyId, r.guestId)) : '/messages';

  return (
    <li className={`rounded-btn border p-4 ${r.status === 'confirmed' && r.cancelRequestedAt ? 'border-coral/40 bg-coral-soft/50' : r.status === 'pending' ? 'border-teal/40 bg-teal-soft/40' : 'border-line'}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">
            {r.guestName}
            {r.live && <span className="ml-2 rounded-full bg-coral-soft px-2 py-0.5 text-xs font-semibold text-coral-text">новый</span>}
          </p>
          <p className="text-sm text-muted">{p?.title ?? r.title ?? 'Объявление снято'}{r.gone ? ' · объявление удалено' : ''}</p>
          {r.live && r.guestId && (
            <div className="mt-1">
              <GuestRatingBadge guestId={r.guestId} rating={r.guestRating} />
            </div>
          )}
        </div>
        <p className="font-bold">≈ {formatPrice(r.total)}</p>
      </div>
      <p className="mt-2 text-sm">
        <span className="font-medium">{r.dates}</span> · {r.guests}
        {r.flexDays ? <span className="text-muted"> · даты ±{r.flexDays} дн.</span> : null}
      </p>
      {r.message && <p className="mt-2 text-sm">«{r.message}»</p>}

      {r.status === 'pending' && r.ended && !asking && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted">Даты прошли, запрос не подтверждён</p>
          <button type="button" onClick={() => setAsking(true)} className="h-9 rounded-btn px-2 text-xs font-semibold text-muted underline underline-offset-2 hover:text-coral-text">
            Отменить запрос
          </button>
        </div>
      )}
      {r.status === 'pending' && !r.ended && !asking && (
        <>
          <p className="mt-3 text-xs text-muted">Договоритесь с гостем в чате, затем подтвердите бронь.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <button type="button" onClick={onConfirm} className="btn-3d-teal h-11 rounded-btn bg-teal-text px-4 text-sm font-semibold text-white hover:brightness-110">
              Подтвердить бронь
            </button>
            <Link href={chatHref} className="btn-3d-light flex h-11 items-center justify-center gap-1.5 rounded-btn border border-line px-4 text-sm font-semibold hover:border-muted">
              <Icon name="chat" size={16} /> Написать гостю
            </Link>
            <button type="button" onClick={() => setAsking(true)} className="btn-3d-light h-11 rounded-btn border border-line px-4 text-sm font-semibold text-coral-text hover:border-coral">
              Отменить
            </button>
          </div>
        </>
      )}

      {asking && (r.status === 'pending' || r.status === 'confirmed') && (
        <div role="alertdialog" aria-label="Подтверждение отмены" className="mt-3 rounded-btn bg-coral-soft p-3">
          <p className="text-sm font-semibold">{r.status === 'confirmed' ? 'Отменить подтверждённую бронь?' : 'Отменить запрос?'}</p>
          <p className="mt-0.5 text-xs text-ink/80">Гость увидит, что бронь не состоялась. Отменить это действие нельзя.</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => {
                onCancel();
                setAsking(false);
              }}
              className="btn-3d-danger h-10 rounded-btn bg-coral-text px-4 text-sm font-semibold text-white"
            >
              Да, отменить
            </button>
            <button type="button" onClick={() => setAsking(false)} className="btn-3d-light h-10 rounded-btn border border-line bg-white px-4 text-sm font-semibold">
              Назад
            </button>
          </div>
        </div>
      )}

      {r.status === 'confirmed' && r.cancelRequestedAt && !r.ended && !asking && (
        <div className="mt-3 rounded-btn bg-white p-3 ring-1 ring-coral/30">
          <p className="text-sm font-semibold text-coral-text">Гость просит отменить бронь</p>
          {r.cancelReason ? <p className="mt-0.5 text-sm">«{r.cancelReason}»</p> : <p className="mt-0.5 text-xs text-muted">Причину не указал</p>}
          <p className="mt-1 text-xs text-muted">Пока вы не ответили, даты заняты. Подтвердите — даты освободятся. Если гость уже платил, о возврате договоритесь {r.gone ? 'по телефону' : 'в чате'}.</p>
          {r.live && <BookingPhone bookingId={r.id} who="гостя" />}
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <button type="button" onClick={onAcceptCancel} className="btn-3d-danger h-11 rounded-btn bg-coral-text px-4 text-sm font-semibold text-white">
              Подтвердить отмену
            </button>
            {!r.gone && (
              <Link href={chatHref} className="btn-3d-light flex h-11 items-center justify-center gap-1.5 rounded-btn border border-line px-4 text-sm font-semibold hover:border-muted">
                <Icon name="chat" size={16} /> Написать гостю
              </Link>
            )}
            <button type="button" onClick={onKeep} className="btn-3d-light h-11 rounded-btn border border-line px-4 text-sm font-semibold hover:border-muted">
              Оставить бронь
            </button>
          </div>
        </div>
      )}

      {r.status === 'confirmed' && (!r.cancelRequestedAt || r.ended) && !asking && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-teal-text">✓ Бронь подтверждена</p>
            {r.live && <BookingPhone bookingId={r.id} who="гостя" />}
          </div>
          {r.started ? (
            <p className="text-xs text-muted">
              {r.ended ? 'Поездка закончилась.' : 'Поездка началась — отмена только по просьбе гостя.'} Гость не приехал?{' '}
              <Link href={`/support?new=1&topic=booking&booking=${encodeURIComponent(r.id)}`} className="font-semibold text-teal-text underline underline-offset-2">
                Напишите в поддержку
              </Link>
            </p>
          ) : (
            <button type="button" onClick={() => setAsking(true)} className="h-9 rounded-btn px-2 text-xs font-semibold text-muted underline underline-offset-2 hover:text-coral-text">
              Отменить бронь
            </button>
          )}
        </div>
      )}

      {r.status === 'cancelled' && (
        <p className="mt-3 text-sm font-semibold text-coral-text">
          {r.cancelledBy === 'guest' ? (r.cancelRequestedAt ? 'Отменено по просьбе гостя' : 'Гость отозвал запрос') : r.cancelledBy === 'support' ? `Отменено поддержкой${r.cancelReason ? `: ${r.cancelReason}` : ''}` : 'Отменено'}
        </p>
      )}
      {r.status === 'completed' && (
        <div className="mt-3">
          <p className="text-sm font-semibold text-muted">Поездка завершена</p>
          {r.canReport && (
            <p className="mt-0.5 text-xs text-muted">
              Гость не приехал?{' '}
              <Link href={`/support?new=1&topic=booking&booking=${encodeURIComponent(r.id)}`} className="font-semibold text-teal-text underline underline-offset-2">
                Напишите в поддержку
              </Link>
            </p>
          )}
        </div>
      )}

      {r.review && (r.review.todo || r.review.myRating != null) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {r.review.myRating != null ? (
            <p className="flex items-center gap-1.5 text-sm text-muted">
              Ваша оценка гостя: <Stars value={r.review.myRating} size={14} />
            </p>
          ) : (
            <Link href={`/reviews?b=${encodeURIComponent(r.id)}`} className="btn-3d flex h-10 items-center gap-1.5 rounded-btn bg-coral px-4 text-sm font-semibold text-white">
              <Icon name="star" size={16} filled /> Оценить гостя
            </Link>
          )}
        </div>
      )}
    </li>
  );
}

export function Kpi({ icon, label, value, delta, note, bar }: { icon: IconName; label: string; value: string; delta?: string; note: string; bar?: number }) {
  return (
    <div className="rounded-card bg-white p-5 shadow-soft">
      <p className="flex items-center gap-2 text-sm font-medium text-muted">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-soft text-teal-text">
          <Icon name={icon} size={16} />
        </span>
        {label}
      </p>
      <p className="mt-3 text-3xl font-bold tabular-nums">{value}</p>
      {bar != null && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={bar} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
          <div className="h-full rounded-full bg-teal" style={{ width: `${bar}%` }} />
        </div>
      )}
      <p className="mt-2 text-sm">
        {delta && <span className="mr-1 rounded-md bg-teal-soft px-1.5 py-0.5 font-semibold text-teal-text">{delta}</span>}
        <span className="text-muted">{note}</span>
      </p>
    </div>
  );
}
