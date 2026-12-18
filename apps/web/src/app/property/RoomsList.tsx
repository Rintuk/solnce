'use client';

import { useState } from 'react';
import type { Property, RoomType } from '@solnce/types';
import { bedsLabel, formatPrice, plural, quote, roomHighlights, unitsLabel } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { CardPhotos } from '@/components/CardPhotos';
import { RoomDetails } from './RoomDetails';
import { Stepper } from '@/components/Stepper';
import { DORM_LABEL, MEALS_LABEL } from '@/lib/listings';
import { formatRating, roomRatings, useListingReviews } from '@/lib/reviews';

export type RoomPick = { id: string; units: number };

/** Сколько гостей помещается в выбранные номера */
export const roomGuestsMax = (r: RoomType, units: number) => (r.kind === 'bed' ? units : r.guests * units);

/** Короткое описание категории: «2 гостя · 1 кровать · 18 м² · Завтрак» */
function roomFacts(r: RoomType): string[] {
  const out: string[] = [];
  if (r.kind === 'bed') {
    out.push(DORM_LABEL[r.dorm ?? 'mixed']);
    if ((r.bedding?.bunk ?? 0) > 0) out.push('двухъярусная кровать');
  }
  else {
    out.push(`${r.guests} ${plural(r.guests, ['гость', 'гостя', 'гостей'])}`);
    const beds = bedsLabel(r);
    if (beds) out.push(beds);
    if (r.areaM2) out.push(`${r.areaM2} м²`);
  }
  out.push(MEALS_LABEL[r.meals]);
  return out;
}

/**
 * Категории номеров на странице объекта. free — сколько свободно на выбранные даты (null — даты не выбраны).
 * selectable=false — только просмотр (хозяин, пример объявления).
 */
export function RoomsList({
  p,
  dates,
  free,
  pick,
  onPick,
  selectable,
}: {
  p: Property;
  dates: { checkIn: string; checkOut: string } | null;
  free: (r: RoomType) => number;
  pick: RoomPick | null;
  onPick: (v: RoomPick | null) => void;
  selectable: boolean;
}) {
  const rooms = p.rooms ?? [];
  // «Подробнее о номере»: какая категория и с какого фото открыть
  const [details, setDetails] = useState<{ id: string; start: number } | null>(null);
  // оценки гостей по номерам — из отзывов тех, кто жил в этой категории
  const { items: reviews } = useListingReviews(p.id);
  const ratings = roomRatings(reviews);
  return (
    <section id="nomera" className="scroll-mt-24">
      <h2 className="font-display text-2xl font-bold">{rooms.every((r) => r.kind === 'bed') ? 'Места' : 'Номера'}</h2>
      <p className="mt-1 text-sm text-muted">{dates ? 'Цены и свободные номера — на выбранные даты.' : 'Выберите даты, чтобы увидеть свободные номера.'}</p>
      <ul className="mt-4 space-y-3">
        {rooms.map((r) => {
          const left = free(r);
          const chosen = pick?.id === r.id;
          const units = chosen ? Math.min(pick!.units, Math.max(1, left)) : 1;
          const q = dates ? quote(p, dates.checkIn, dates.checkOut, { room: r, units: 1 }) : null;
          const none = !!dates && left <= 0;
          const unitWord = r.kind === 'bed' ? 'за место' : 'за номер';
          return (
            <li key={r.id} className={`overflow-hidden rounded-card border-2 bg-white shadow-soft transition ${chosen ? 'border-teal' : 'border-transparent'} ${none ? 'opacity-70' : ''}`}>
              <div className="flex flex-col sm:flex-row">
                {/* фото номера листаются пальцем или стрелками; нажатие — на весь экран */}
                <div
                  className="group relative aspect-[16/9] w-full cursor-zoom-in overflow-hidden sm:aspect-auto sm:min-h-[150px] sm:w-56 sm:shrink-0"
                  onClick={(e) => {
                    const strip = (e.currentTarget.firstElementChild as HTMLElement | null) ?? null;
                    const at = strip && strip.clientWidth ? Math.round(strip.scrollLeft / strip.clientWidth) : 0;
                    setDetails({ id: r.id, start: at });
                  }}
                >
                  <CardPhotos images={r.images.length ? r.images : (p.images ?? []).slice(0, 1)} tones={p.photos} variant={r.name.length} title={r.name} listingId={p.id} />
                </div>
                <div className="flex min-w-0 flex-1 flex-col p-4">
                  <button type="button" onClick={() => setDetails({ id: r.id, start: 0 })} className="text-left font-display text-lg font-bold leading-tight hover:underline">
                    {r.name}
                  </button>
                  {ratings[r.id] && (
                    <button type="button" onClick={() => setDetails({ id: r.id, start: 0 })} className="mt-1 flex items-center gap-1 text-sm hover:underline">
                      <Icon name="star" size={14} filled className="text-[#E8A33D]" />
                      <b>{formatRating(ratings[r.id].rating, 1)}</b>
                      <span className="text-muted">
                        · {ratings[r.id].count} {plural(ratings[r.id].count, ['отзыв', 'отзыва', 'отзывов'])} об этом номере
                      </span>
                    </button>
                  )}
                  <p className="mt-1 text-sm text-muted">{roomFacts(r).join(' · ')}</p>
                  {roomHighlights(r, 4).length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {roomHighlights(r, 4).map((h) => (
                        <li key={h} className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-ink/85">
                          {h}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-2">
                    <button type="button" onClick={() => setDetails({ id: r.id, start: 0 })} className="text-sm font-semibold text-teal-text hover:underline">
                      Все фото и удобства
                    </button>
                  </p>

                  <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      {q && q.nights > 0 ? (
                        <>
                          <p className="text-lg font-bold">
                            {formatPrice(q.accommodation)} <span className="text-sm font-normal text-muted">{unitWord}</span>
                          </p>
                          <p className="text-xs text-muted">
                            за {q.nights} {plural(q.nights, ['сутки', 'суток', 'суток'])}
                          </p>
                        </>
                      ) : (
                        <p className="text-lg font-bold">
                          {formatPrice(r.price)} <span className="text-sm font-normal text-muted">{unitWord} / сутки</span>
                        </p>
                      )}
                      {dates && (
                        <p className={`mt-1 text-sm font-semibold ${none ? 'text-coral-text' : left <= 3 ? 'text-coral-text' : 'text-teal-text'}`}>
                          {none ? 'Нет мест на эти даты' : left <= 3 ? `Осталось ${unitsLabel(r, left)}` : `Свободно ${unitsLabel(r, left)}`}
                        </p>
                      )}
                    </div>
                    {selectable && !none && (
                      <button
                        type="button"
                        aria-pressed={chosen}
                        onClick={() => onPick(chosen ? null : { id: r.id, units: 1 })}
                        className={`flex h-11 items-center gap-2 rounded-btn px-5 text-sm font-semibold ${chosen ? 'bg-teal text-white' : 'btn-3d bg-coral text-white'}`}
                      >
                        {chosen && <Icon name="check" size={16} />}
                        {chosen ? 'Выбрано' : 'Выбрать'}
                      </button>
                    )}
                  </div>

                  {selectable && chosen && left > 1 && (
                    <div className="mt-3 rounded-btn border border-line px-3">
                      <Stepper
                        label={r.kind === 'bed' ? 'Сколько мест' : 'Сколько номеров'}
                        hint={dates ? `Свободно ${left}` : undefined}
                        value={units}
                        min={1}
                        max={dates ? left : r.count}
                        onChange={(v) => onPick({ id: r.id, units: v })}
                      />
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {(() => {
        const r = details && rooms.find((x) => x.id === details.id);
        if (!r || !details) return null;
        const left = dates ? free(r) : null;
        const q = dates ? quote(p, dates.checkIn, dates.checkOut, { room: r, units: 1 }) : null;
        const chosen = pick?.id === r.id;
        return (
          <RoomDetails
            p={p}
            r={r}
            start={details.start}
            nights={q && q.nights > 0 ? q.nights : null}
            total={q && q.nights > 0 ? q.accommodation : null}
            left={left}
            chosen={chosen}
            units={chosen ? Math.min(pick!.units, Math.max(1, left ?? r.count)) : 1}
            selectable={selectable}
            onPick={(u) => onPick(u === null ? null : { id: r.id, units: u })}
            onClose={() => setDetails(null)}
            reviews={reviews.filter((x) => x.room_id === r.id)}
          />
        );
      })()}
    </section>
  );
}
