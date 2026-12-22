'use client';

import Link from 'next/link';
import type { BookingStatus } from '@solnce/types';
import { bookingRoomLabel, formatNumber, formatRange, guestsLabel, plural } from '@solnce/api-client';
import { Icon, type IconName } from '@/components/Icon';
import { HostShell } from '@/components/host/HostShell';
import { RequestCard, type RequestView } from '@/components/host/HostCards';
import { useApp } from '@/lib/store';
import { useOwnListings } from '@/lib/useOwnListings';
import { routes } from '@/lib/routes';
import { newDraft, propertyOwner } from '@/lib/listings';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useViews } from '@/lib/views';
import { useDemand } from '@/lib/offers';
import { shortTitle } from '@/lib/occupancy';
import { canWrite, useGuestRatings, useReviewTasks } from '@/lib/reviews';

/** Панель хозяина: то, что нужно каждый день — запросы на бронь и календарь */
export default function HostPage() {
  const { bookings, updateBookingStatus, cancelBooking, listings } = useApp();
  const { items, ownerId, hostName, saveListing } = useOwnListings();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  // «Добавить объект» — сразу в редактор нового черновика, без промежуточного списка
  const add = () => {
    if (!ownerId) return router.push('/login?why=host&next=/host');
    if (adding) return;
    setAdding(true);
    const d = newDraft(ownerId, hostName);
    saveListing(d);
    router.push(routes.edit(d.id, 'place'));
  };
  const views = useViews();
  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString();
  const monthViews = items.reduce((s, i) => s + (views[i.id] ?? []).filter((t) => t >= monthAgo).length, 0);
  const drafts = items.filter((i) => i.status === 'draft').length;
  const { tasks } = useReviewTasks();
  const ratings = useGuestRatings(bookings.map((b) => b.guestId));

  const today = new Date().toISOString().slice(0, 10);
  const twoWeeksAgo = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
  const allRequests: RequestView[] = [
    // только запросы к объектам этого хозяина; объявление удалено — остаются состоявшиеся и идущие поездки
    ...bookings
      .filter((b) => ownerId && (b.hostId ?? propertyOwner(listings, b.propertyId)) === ownerId)
      .filter((b) => !b.listingDeleted || b.status === 'confirmed' || b.status === 'completed')
      .map((b) => ({
      id: b.id,
      live: true,
      guestId: b.guestId,
      propertyId: b.propertyId,
      guestName: b.guestName ?? 'Гость',
      dates: formatRange(b.checkIn, b.checkOut),
      guests: [bookingRoomLabel(b), guestsLabel(b.guests.adults, b.guests.children, b.guests.pets)].filter(Boolean).join(' · '),
      total: b.total,
      message: b.message,
      flexDays: b.flexDays,
      status: b.status,
      title: b.listingTitle,
      gone: b.listingDeleted,
      started: b.checkIn <= today,
      ended: b.checkOut <= today,
      canReport: b.checkOut >= twoWeeksAgo,
      cancelRequestedAt: b.cancelRequestedAt,
      cancelReason: b.cancelReason,
      cancelledBy: b.cancelledBy,
      guestRating: b.guestId ? ratings[b.guestId] : undefined,
      review: (() => {
        const t = tasks.find((x) => x.booking_id === b.id && x.side === 'host');
        return t ? { todo: canWrite(t), myRating: t.my_rating } : undefined;
      })(),
    })),
  ];
  // требуют ответа: новые запросы и просьбы гостей об отмене
  const pending = allRequests.filter((r) => !r.ended && (r.status === 'pending' || (r.status === 'confirmed' && r.cancelRequestedAt))).length;
  const cancelAction = (r: RequestView, action: 'accept' | 'keep') => {
    void cancelBooking(r.id, action).then((err) => err && window.alert(err));
  };
  const setStatus = (r: RequestView, status: BookingStatus) => {
    // чужих броней в списке нет, права ещё раз проверяет база
    updateBookingStatus(r.id, status);
  };

  return (
    <HostShell>
      {/* Короткая сводка — подробности во вкладках «Объекты» и «Статистика» */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Summary icon="chat" value={String(pending)} label={plural(pending, ['новый запрос', 'новых запроса', 'новых запросов'])} href="#zaprosy" accent={pending > 0} />
        <Summary icon="home" value={String(items.length)} label={drafts ? `${plural(items.length, ['объект', 'объекта', 'объектов'])}, черновиков: ${drafts}` : plural(items.length, ['объект', 'объекта', 'объектов'])} href="/host/objects" />
        <Summary icon="search" value={formatNumber(monthViews)} label="просмотров за 30 дней" href="/host/stats" />
      </div>

      <DemandBanner />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section id="zaprosy" className="scroll-mt-24 rounded-card bg-white p-5 shadow-soft">
          <h2 className="font-display text-xl font-bold">Запросы на бронь ({pending})</h2>
          <p className="mt-1 text-sm text-muted">Договоритесь с гостем в чате о датах и оплате, затем подтвердите бронь или отмените запрос.</p>
          <ul className="mt-4 space-y-4">
            {allRequests.map((r) => (
              <RequestCard
                key={r.id}
                r={r}
                onConfirm={() => setStatus(r, 'confirmed')}
                onCancel={() => setStatus(r, 'cancelled')}
                onAcceptCancel={() => cancelAction(r, 'accept')}
                onKeep={() => cancelAction(r, 'keep')}
              />
            ))}
          </ul>
        </section>

        <section className="flex h-fit flex-col gap-3 rounded-card bg-white p-5 shadow-soft">
          <h2 className="font-display text-xl font-bold">Календарь занятости</h2>
          <p className="text-sm text-muted">Отмечайте занятые даты, чтобы гости не присылали запросы на них. Календарь у каждого объекта свой.</p>
          {items.some((i) => i.status !== 'draft') && (
            <Link href="/host/occupancy" className="btn-3d-ink flex h-12 items-center justify-center gap-2 rounded-btn bg-ink font-semibold text-white">
              <Icon name="calendar" size={18} /> Вся занятость на одном экране
            </Link>
          )}
          <ul className="space-y-2">
            {items
              .filter((i) => i.status !== 'draft')
              .map((i) => (
                <li key={i.id}>
                  <Link href={routes.edit(i.id, 'calendar')} className="btn-3d-light flex h-11 items-center justify-between gap-2 rounded-btn border border-line px-3 text-sm font-semibold hover:border-muted">
                    <span className="truncate" title={i.property.title}>{shortTitle(i.property.title)}</span>
                    <Icon name="calendar" size={18} className="shrink-0 text-teal-text" />
                  </Link>
                </li>
              ))}
          </ul>
          {/* опубликованных ещё нет: черновик можно продолжить, а новый объект — добавить (после «назад» из редактора кнопка не пропадает) */}
          {drafts > 0 && items.every((i) => i.status === 'draft') && (
            <ul className="space-y-2">
              {items.map((i) => (
                <li key={i.id}>
                  <Link href={routes.edit(i.id)} className="btn-3d-light flex h-11 items-center justify-between gap-2 rounded-btn border border-line px-3 text-sm font-semibold hover:border-muted">
                    <span className="truncate">
                      <span className="text-muted">Черновик · </span>
                      {i.property.title.trim() || 'Новый объект'}
                    </span>
                    <span className="shrink-0 text-teal-text">Продолжить</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {items.every((i) => i.status === 'draft') && (
            <button type="button" onClick={add} className="btn-3d-light flex h-11 w-full items-center justify-center gap-2 rounded-btn border border-line text-sm font-semibold hover:border-muted">
              {adding && <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-ink" />}
              Добавить объект
            </button>
          )}
        </section>
      </div>
    </HostShell>
  );
}

function Summary({ icon, value, label, href, accent = false }: { icon: IconName; value: string; label: string; href: string; accent?: boolean }) {
  // компактно: на телефоне — столбиком, на компьютере — в строку (значок · число и подпись · стрелка)
  return (
    <Link
      href={href}
      className={`group flex min-w-0 flex-col items-start gap-1.5 rounded-card px-3 py-2.5 shadow-soft transition hover:shadow-md sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-3 ${accent ? 'bg-coral-soft' : 'bg-white'}`}
    >
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full sm:h-10 sm:w-10 ${accent ? 'bg-coral text-white' : 'bg-teal-soft text-teal-text'}`}>
        <Icon name={icon} size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-xl font-bold leading-none tabular-nums sm:text-2xl ${accent ? 'text-coral-text' : ''}`}>{value}</span>
        <span className="mt-1 block text-xs leading-tight text-muted">{label}</span>
      </span>
      <Icon name="chevron" size={16} className="hidden shrink-0 text-muted transition group-hover:translate-x-0.5 sm:block" />
    </Link>
  );
}

/** «Спрос рядом»: сколько гостей ищут жильё рядом, а ваш объект им почти подходит */
function DemandBanner() {
  const { items, ready } = useDemand();
  if (!ready || items.length === 0) return null;
  const fresh = items.filter((r) => !r.offer_status || r.offer_status === 'withdrawn' || r.offer_status === 'expired').length;
  return (
    <Link href="/host/demand" className="mt-4 flex items-center gap-3 rounded-card bg-teal-soft p-4 shadow-soft transition hover:brightness-[0.98]">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-teal-text">
        <Icon name="radar" size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">
          Спрос рядом: {items.length} {plural(items.length, ['гость ищет', 'гостя ищут', 'гостей ищут'])} жильё рядом с вами
        </span>
        <span className="block text-sm text-ink/80">
          {fresh ? `Ваш объект им почти подходит — предложите цену (${fresh} без ответа)` : 'Вы уже ответили всем'}
        </span>
      </span>
      <Icon name="chevron" size={18} />
    </Link>
  );
}
