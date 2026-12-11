'use client';

import Link from 'next/link';
import { formatPrice, formatRange, getProperty, guestsLabel } from '@solnce/api-client';
import type { BookingStatus } from '@solnce/types';
import { Icon } from '@/components/Icon';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { Kapi } from '@/components/kapi/Kapi';
import { useApp } from '@/lib/store';
import { useAuth } from '@/lib/auth';
import { chatId } from '@/lib/chats';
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
  cancelled: { label: 'Хозяин отменил запрос', cls: 'bg-coral-soft text-coral-text' },
  completed: { label: 'Поездка завершена', cls: 'bg-cream text-muted' },
};

/** Мои поездки: только запросы на бронь этого гостя */
export default function TripsPage() {
  const { bookings, ready } = useApp();
  const { signedIn, profile, loading } = useAuth();
  const me = profile?.id;
  const { tasks } = useReviewTasks();
  const mine = bookings.filter((b) => me && b.guestId === me).sort((a, b) => b.checkIn.localeCompare(a.checkIn));

  if (loading || !ready) return <div className="mx-auto mt-10 h-40 max-w-[760px] animate-pulse rounded-card bg-white/60" aria-label="Загружаем" />;

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 md:px-8">
      <h1 className="font-display text-3xl font-bold md:text-4xl">Мои поездки</h1>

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
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {mine.map((b) => {
            const bp = getProperty(b.propertyId);
            return (
              <li key={b.id} className="flex gap-4 rounded-card bg-white p-4 shadow-soft">
                <PropertyPhoto src={bp?.images?.[0]} tone={bp?.photos[0]} variant={2} className="h-20 w-24 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  {bp ? (
                    <Link href={routes.property(bp.id)} className="font-display font-semibold hover:underline">
                      {bp.title}
                    </Link>
                  ) : (
                    <p className="font-display font-semibold text-muted">Объявление снято</p>
                  )}
                  <p className="text-sm text-muted">
                    {formatRange(b.checkIn, b.checkOut)} · {guestsLabel(b.guests.adults, b.guests.children)}
                  </p>
                  <p className="text-sm text-muted">≈ {formatPrice(b.total)} · оплата хозяину</p>
                  <p className={`mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[b.status].cls}`}>{STATUS[b.status].label}</p>
                  {b.status === 'pending' && <p className="mt-1 text-xs text-muted">Договоритесь с хозяином в чате — он подтвердит бронь.</p>}
                  {b.status === 'confirmed' && (
                    <>
                      <p className="mt-1 text-xs text-muted">Оплата — напрямую хозяину, как договоритесь.</p>
                      <BookingPhone bookingId={b.id} who="хозяина" />
                      <BookingPlace bookingId={b.id} />
                    </>
                  )}
                  {b.status === 'cancelled' && (
                    <p className="mt-1 text-xs text-muted">
                      Не договорились — посмотрите{' '}
                      <Link href="/" className="font-semibold text-teal-text underline underline-offset-2">
                        другие варианты
                      </Link>
                      .
                    </p>
                  )}
                  {(() => {
                    const t = tasks.find((x) => x.booking_id === b.id);
                    if (!t) return null;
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
                </div>
              </li>
            );
          })}
        </ul>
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
