'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import type { HostListing } from '@solnce/types';
import { amenities, canHaveRooms, facilitiesOf, facilityLabel, formatNumber, formatPrice, hasRooms, hostPropertyIds, plural, roomsSummary } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { HostShell } from '@/components/host/HostShell';
import { Kapi } from '@/components/kapi/Kapi';
import { STATUS_LABEL, hasResortArea, stepsFor, TYPE_OPTIONS, normalize, publishIssues, stepIssues, type StepId } from '@/lib/listings';
import { deletePhoto } from '@/lib/photos';
import { useEditableListing, useOwnListings } from '@/lib/useOwnListings';
import { routes } from '@/lib/routes';
import { useViews } from '@/lib/views';
import { useApp } from '@/lib/store';
import { AfterPause } from '@/components/AfterPause';
import { usePhoneGate } from '@/components/PhoneVerify';

/** Краткое содержимое раздела для списка */
function summary(l: HostListing, step: StepId, booked = 0): string {
  switch (step) {
    case 'place':
      return [TYPE_OPTIONS.find((t) => t.id === l.type)?.label, l.settlement, ...(hasResortArea(l.type) ? [l.resort?.trim(), l.area === 'private' ? 'Частный сектор' : l.area === 'resort' && !l.resort?.trim() ? 'Пансионат' : ''] : [])].filter(Boolean).join(' · ') || '—';
    case 'photos':
      return `${l.images?.length ?? 0} фото`;
    case 'about':
      if (!l.title) return '—';
      // у пансионата, отеля, хостела — номера и категории, а не общая вместимость
      if (canHaveRooms(l.type)) return [l.title, roomsSummary(l)].filter(Boolean).join(' · ');
      return `${l.title} · до ${l.guestsMax} ${plural(l.guestsMax, ['гостя', 'гостей', 'гостей'])}`;
    case 'amenities':
    {
      const names = canHaveRooms(l.type)
        ? [...facilitiesOf(l).map((f) => facilityLabel(f.id)), ...(l.customAmenities ?? []).map((c) => c.label)]
        : [...l.amenities.map((a) => amenities.find((x) => x.id === a)?.label ?? ''), ...(l.customAmenities ?? []).map((c) => c.label)];
      return names.length ? names.slice(0, 3).join(', ') + (names.length > 3 ? ` и ещё ${names.length - 3}` : '') : 'Не указаны';
    }
    case 'activities':
    {
      const n = l.experiences.length + (l.customExperiences?.length ?? 0);
      return n ? `${n} ${plural(n, ['занятие', 'занятия', 'занятий'])}` : 'Не указаны';
    }
    case 'price':
      return l.pricePerNight
        ? [
            `${hasRooms(l) ? 'от ' : ''}${formatPrice(l.pricePerNight)} / сутки`,
            l.weekendPrice ? `выходные ${formatPrice(l.weekendPrice)}` : '',
            l.seasonalPrices?.length ? `особых цен: ${l.seasonalPrices.length}` : '',
            l.minNights && l.minNights > 1 ? `от ${l.minNights} суток` : '',
          ]
            .filter(Boolean)
            .join(' · ')
        : '—';
    case 'calendar':
    {
      // закрытые хозяином дни и предстоящие подтверждённые брони гостей
      const parts = [
        l.blockedDates.length ? `Закрыто дней: ${l.blockedDates.length}` : '',
        booked ? `${booked} ${plural(booked, ['бронь', 'брони', 'броней'])} впереди` : '',
      ].filter(Boolean);
      return parts.length ? parts.join(' · ') : 'Все даты свободны';
    }
    default:
      return '';
  }
}

/** Управление объектом: /host/objects/manage?id=… */
export default function ManageListingPage() {
  return (
    <Suspense fallback={<p className="py-20 text-center text-muted">Загружаем…</p>}>
      <ManageListing />
    </Suspense>
  );
}

function ManageListing() {
  const id = useSearchParams().get('id') ?? '';
  const router = useRouter();
  const live = useEditableListing(id);
  // после удаления страница остаётся как была, пока не откроется список (без мелькания пустоты)
  const [gone, setGone] = useState<HostListing | null>(null);
  const listing = gone ?? live;
  const views = useViews();
  const { bookings } = useApp();
  const { saveListing, removeListing } = useOwnListings();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const phone = usePhoneGate('Чтобы объявление появилось в поиске, подтвердите номер телефона.');

  if (listing === undefined) return <HostShell bare><p className="py-20 text-center text-muted">Загружаем…</p></HostShell>;
  if (listing === null)
    return (
      <HostShell bare>
        <AfterPause>
          <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14 text-center">
            <Kapi pose="empty" height={140} />
            <h1 className="mt-4 font-display text-2xl font-bold">Объявление не найдено</h1>
            <Link href="/host/objects" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
              Мои объекты
            </Link>
          </div>
        </AfterPause>
      </HostShell>
    );

  const l = listing;
  const issues = publishIssues(l);
  const st = STATUS_LABEL[l.status];
  const perf = l.status === 'draft' ? null : { views: views[l.id]?.length ?? 0, requests: bookings.filter((b) => b.propertyId === l.id).length };
  // при удалении объявления база отменит запросы и будущие брони, а начавшиеся поездки оставит (миграция 054)
  const today = new Date().toISOString().slice(0, 10);
  const open = bookings.filter((b) => b.propertyId === l.id && (b.status === 'pending' || b.status === 'confirmed') && b.checkOut > today);
  const staying = open.filter((b) => b.status === 'confirmed' && b.checkIn <= today && !b.cancelRequestedAt).length;
  const upcoming = open.length - staying;
  const booked = bookings.filter((b) => b.propertyId === l.id && b.status === 'confirmed' && b.checkOut > today).length;
  const setStatus = (status: HostListing['status']) => saveListing(normalize({ ...l, status }));

  const doDelete = () => {
    setGone(l);
    if (hostPropertyIds.includes(l.id)) {
      // объект-пример: запоминаем, что удалён
      saveListing({ ...l, status: 'deleted' });
    } else {
      // фото из хранилища стирает deleteListingDb: обложки, сохранённые в бронях гостей, он оставляет
      (l.images ?? []).filter((ref) => !ref.startsWith('http')).forEach((ref) => void deletePhoto(ref));
      removeListing(l.id);
    }
    router.replace('/host/objects');
  };

  return (
    <HostShell bare>
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-4 md:px-8">
        <Link href="/host/objects" className="flex h-11 w-fit items-center gap-1 rounded-full pr-3 text-sm font-semibold hover:bg-white">
          <Icon name="back" /> Мои объекты
        </Link>

        <div className="mt-2 flex gap-4">
          <PropertyPhoto src={l.images?.[0]} tone={l.photos[0]} variant={4} className="h-24 w-28 shrink-0 rounded-xl sm:h-28 sm:w-36" />
          <div className="min-w-0">
            <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${st.cls}`}>{st.text}</span>
            <h1 className="mt-1 font-display text-2xl font-bold leading-tight">{l.title || 'Без названия'}</h1>
            <p className="text-sm text-muted">
              {perf ? `${formatNumber(perf.views)} просмотров · ${perf.requests} ${plural(perf.requests, ['запрос', 'запроса', 'запросов'])}` : 'Статистика появится после публикации'}
            </p>
          </div>
        </div>

        {/* Главное действие */}
        <div className="mt-5 rounded-card bg-white p-4 shadow-soft">
          {l.status === 'blocked' && (
            <div className="rounded-btn bg-coral-soft p-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-coral-text">
                <Icon name="shield" size={18} /> Объявление снято модератором
              </p>
              {l.moderation?.reason && <p className="mt-1 text-sm">Причина: {l.moderation.reason}</p>}
              {l.moderation?.recheckRequested ? (
                <p className="mt-2 text-sm font-semibold text-teal-text">Отправлено на проверку — модератор посмотрит и вернёт объявление в поиск.</p>
              ) : (
                <>
                  <p className="mt-2 text-sm text-ink/80">Исправьте объявление и отправьте на проверку. Вернуть его в поиск может только модератор.</p>
                  <button
                    type="button"
                    onClick={() => saveListing({ ...l, moderation: { reason: l.moderation?.reason ?? '', at: l.moderation?.at ?? new Date().toISOString(), recheckRequested: true, recheckAt: new Date().toISOString() } })}
                    className="btn-3d mt-3 h-11 w-full rounded-btn bg-coral px-4 text-sm font-semibold text-white"
                  >
                    Я исправил — отправить на проверку
                  </button>
                </>
              )}
            </div>
          )}
          {l.status === 'draft' && (
            <>
              <p className="text-sm">{issues.length ? `Осталось заполнить: ${issues.length}. После этого объявление можно опубликовать.` : 'Всё заполнено — можно публиковать!'}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={routes.edit(l.id, issues[0]?.step ?? 'publish')} className="btn-3d flex h-11 flex-1 items-center justify-center rounded-btn bg-coral px-4 font-semibold text-white">
                  {issues.length ? 'Продолжить заполнение' : 'Перейти к публикации'}
                </Link>
              </div>
            </>
          )}
          {l.status === 'published' && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex flex-1 items-center gap-2 text-sm font-semibold text-teal-text">
                <Icon name="check" size={18} /> Гости видят объявление в поиске
              </p>
              <button type="button" onClick={() => setStatus('hidden')} className="btn-3d-light h-11 rounded-btn border border-line px-4 text-sm font-semibold hover:border-muted">
                Скрыть из поиска
              </button>
            </div>
          )}
          {l.status === 'hidden' && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex-1 text-sm">Объявление скрыто: гости его не находят, новые запросы не приходят.</p>
              <button type="button" disabled={issues.length > 0} onClick={() => phone.guard(() => setStatus('published'))} className="btn-3d h-11 rounded-btn bg-coral px-4 text-sm font-semibold text-white disabled:opacity-50">
                Вернуть в поиск
              </button>
            </div>
          )}
          <Link href={routes.property(l.id)} className="btn-3d-light mt-3 flex h-11 items-center justify-center gap-2 rounded-btn border border-line text-sm font-semibold hover:border-muted">
            Посмотреть как гость
          </Link>
        </div>

        {/* Разделы */}
        <h2 className="mt-8 font-display text-xl font-bold">Что можно изменить</h2>
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card bg-white shadow-soft">
          {stepsFor(l).filter((s) => s.id !== 'publish').map((s) => {
            const bad = stepIssues(l, s.id);
            return (
              <li key={s.id}>
                <Link href={routes.edit(l.id, s.id)} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-cream">
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${bad.length ? 'bg-coral-soft text-coral-text' : 'bg-teal text-white'}`}>
                    {bad.length ? '!' : <Icon name="check" size={14} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{s.title}</span>
                    <span className="block truncate text-sm text-muted">{bad.length ? bad[0] : summary(l, s.id, booked)}</span>
                  </span>
                  <span className="text-sm font-semibold text-teal-text">Изменить</span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Удаление */}
        <div className="mt-8">
          {confirmDelete ? (
            <div role="alertdialog" aria-label="Подтверждение удаления" className="rounded-card bg-coral-soft p-4">
              <p className="font-semibold">Удалить объявление «{l.title || 'Без названия'}»?</p>
              <p className="mt-1 text-sm text-ink/80">Объявление и его фото будут удалены. Отменить это нельзя. Переписка с гостями, у которых были брони, сохранится у них только для чтения. Если хотите на время убрать его из поиска — лучше «Скрыть».</p>
              {upcoming > 0 && (
                <p className="mt-2 text-sm font-semibold text-coral-text">
                  По объявлению {upcoming} {plural(upcoming, ['предстоящая бронь', 'предстоящие брони', 'предстоящих броней'])} — {upcoming === 1 ? 'она будет отменена' : 'они будут отменены'}, гости получат уведомление.
                </p>
              )}
              {staying > 0 && (
                <p className="mt-2 text-sm font-semibold text-coral-text">
                  Сейчас по объявлению {staying} {plural(staying, ['начавшаяся поездка', 'начавшиеся поездки', 'начавшихся поездок'])} — {staying === 1 ? 'она останется' : 'они останутся'} в силе, после выезда гость сможет оставить отзыв.
                </p>
              )}
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={doDelete} className="btn-3d-danger h-11 rounded-btn bg-coral-text px-4 text-sm font-semibold text-white">
                  Да, удалить
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="btn-3d-light h-11 rounded-btn border border-line bg-white px-4 text-sm font-semibold">
                  Отмена
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="h-11 rounded-btn px-2 text-sm font-semibold text-coral-text underline-offset-4 hover:underline">
              Удалить объявление
            </button>
          )}
        </div>
      </div>
      {phone.dialog}
    </HostShell>
  );
}
