'use client';

import { useEffect, useRef, useState } from 'react';
import type { Property, RoomType } from '@solnce/types';
import { BATH_LABEL, ROOM_FEATURE_GROUPS, ROOM_FEATURES, bedsLabel, facilitiesOf, facilityLabel, formatPrice, plural, roomFeatures, unitsLabel } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { PhotoViewer } from '@/components/PhotoViewer';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { Stepper } from '@/components/Stepper';
import { ReviewCard, ScoreBars } from '@/components/reviews/Reviews';
import { ROOM_SCORE_IDS, formatRating, scoreAverages, type ReviewRow } from '@/lib/reviews';
import { DORM_LABEL, MEALS_LABEL } from '@/lib/listings';

/**
 * «Подробнее о номере»: все фото категории, кровати, санузел, всё, что есть в номере, и удобства объекта.
 * Внизу — цена на даты, сколько свободно и «Выбрать» (как на Booking, но без закрытия окна).
 */
export function RoomDetails({
  p,
  r,
  start = 0,
  nights,
  total,
  left,
  chosen,
  units,
  selectable,
  onPick,
  onClose,
  reviews = [],
}: {
  p: Property;
  r: RoomType;
  start?: number;
  /** Цена за выбранные даты (за 1 номер/место) — null, если даты не выбраны */
  nights: number | null;
  total: number | null;
  /** Свободно на даты; null — даты не выбраны */
  left: number | null;
  chosen: boolean;
  units: number;
  selectable: boolean;
  onPick: (units: number | null) => void;
  onClose: () => void;
  /** Отзывы гостей, которые жили в этом номере */
  reviews?: ReviewRow[];
}) {
  const images = r.images.length ? r.images : (p.images ?? []).slice(0, 1);
  const [i, setI] = useState(Math.min(start, Math.max(0, images.length - 1)));
  const [viewer, setViewer] = useState<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const bed = r.kind === 'bed';
  const feats = roomFeatures(r);
  const none = left !== null && left <= 0;
  const unitWord = bed ? 'за место' : 'за номер';

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  useEffect(() => {
    // Esc закрывает окно, но не поверх полноэкранного просмотра фото
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && viewer === null && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewer, onClose]);
  // открыли с 3-го фото — сразу показываем его
  useEffect(() => {
    const el = strip.current;
    if (el && i > 0) el.scrollTo({ left: i * el.clientWidth });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (n: number) => {
    const el = strip.current;
    if (!el) return;
    const next = Math.min(images.length - 1, Math.max(0, n));
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
  };

  const facts: { icon: 'users' | 'bed' | 'area' | 'bath'; text: string }[] = [];
  if (bed) facts.push({ icon: 'users', text: DORM_LABEL[r.dorm ?? 'mixed'] });
  else facts.push({ icon: 'users', text: `до ${r.guests} ${plural(r.guests, ['гостя', 'гостей', 'гостей'])}` });
  const beds = bedsLabel(r);
  if (beds) facts.push({ icon: 'bed', text: beds });
  if (r.areaM2) facts.push({ icon: 'area', text: `${r.areaM2} м²` });
  if (r.bath) facts.push({ icon: 'bath', text: BATH_LABEL[r.bath] });

  const shared = [...facilitiesOf(p).map((f) => facilityLabel(f.id) + (f.paid ? ' (за доплату)' : '')), ...(p.customAmenities ?? []).map((c) => c.label)];

  return (
    <>
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-cream shadow-2xl outline-none sm:max-w-4xl sm:rounded-[28px]"
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="sm:grid sm:grid-cols-[1.25fr_1fr] sm:gap-5 sm:p-5">
            {/* фото: листаются пальцем и стрелками, нажатие — на весь экран */}
            <div>
              <div className="group relative aspect-[4/3] overflow-hidden bg-sand-soft sm:rounded-2xl">
                <div
                  ref={strip}
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
                  }}
                  className="no-scrollbar absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
                >
                  {images.map((src, k) => (
                    <button key={src + k} type="button" onClick={() => setViewer(k)} aria-label={`Открыть фото ${k + 1} на весь экран`} className="relative h-full w-full shrink-0 cursor-zoom-in snap-center snap-always">
                      <PropertyPhoto src={src} tone={p.photos[k] ?? p.photos[0]} variant={k} label={`${r.name}, фото ${k + 1} из ${images.length}`} className="absolute inset-0" />
                    </button>
                  ))}
                </div>
                {images.length > 1 && (
                  <>
                    <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-ink/60 px-2.5 py-1 text-xs font-semibold text-[#fff]">
                      {i + 1} / {images.length}
                    </span>
                    {i > 0 && (
                      <button type="button" aria-label="Предыдущее фото" onClick={() => go(i - 1)} className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-[#fff]/90 text-[#0A2F35] shadow-md sm:flex">
                        <Icon name="back" size={18} />
                      </button>
                    )}
                    {i < images.length - 1 && (
                      <button type="button" aria-label="Следующее фото" onClick={() => go(i + 1)} className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-[#fff]/90 text-[#0A2F35] shadow-md sm:flex">
                        <Icon name="chevron" size={18} />
                      </button>
                    )}
                  </>
                )}
                <button type="button" onClick={onClose} aria-label="Закрыть" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#fff]/90 text-[#0A2F35] shadow-md sm:hidden">
                  <Icon name="close" size={18} />
                </button>
              </div>
              {images.length > 1 && (
                <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto px-4 sm:px-0">
                  {images.map((src, k) => (
                    <button key={src + k} type="button" onClick={() => go(k)} aria-label={`Фото ${k + 1}`} className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${k === i ? 'border-teal' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                      <PropertyPhoto src={src} tone={p.photos[k] ?? p.photos[0]} variant={k} label="" className="h-full w-full" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="px-5 pb-4 pt-4 sm:p-0">
              <div className="flex items-start gap-3">
                <h2 id="room-title" className="min-w-0 flex-1 font-display text-2xl font-bold leading-tight">
                  {r.name}
                </h2>
                <button type="button" onClick={onClose} aria-label="Закрыть" className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-soft hover:bg-sand-soft sm:flex">
                  <Icon name="close" size={18} />
                </button>
              </div>
              <ul className="mt-3 space-y-1.5">
                {facts.map((f) => (
                  <li key={f.text} className="flex items-center gap-2 text-sm">
                    <Icon name={f.icon} size={18} className="shrink-0 text-teal-text" />
                    {f.text}
                  </li>
                ))}
                <li className="flex items-center gap-2 text-sm">
                  <Icon name="check" size={18} className="shrink-0 text-teal-text" />
                  {MEALS_LABEL[r.meals]}
                </li>
              </ul>
              {r.description && <p className="mt-3 text-sm leading-relaxed text-ink/90 [overflow-wrap:anywhere]">{r.description}</p>}
            </div>
          </div>

          <div className="space-y-4 px-5 pb-5 sm:pt-0">
            {feats.length > 0 && (
              <section>
                <h3 className="font-semibold">{bed ? 'Что есть у места и в номере' : 'Что есть в номере'}</h3>
                <div className="mt-2 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  {ROOM_FEATURE_GROUPS.map((g) => {
                    const list = ROOM_FEATURES.filter((f) => f.group === g.id && feats.includes(f.id));
                    if (!list.length) return null;
                    return (
                      <div key={g.id}>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{g.title}</p>
                        <ul className="mt-1 space-y-1">
                          {list.map((f) => (
                            <li key={f.id} className="flex items-center gap-2 text-sm">
                              <Icon name="check" size={16} className="shrink-0 text-teal-text" />
                              {f.label}
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
            {/* оценки и отзывы именно этого номера */}
            <section>
              <h3 className="font-semibold">Отзывы об этом {bed ? 'месте' : 'номере'}</h3>
              {reviews.length === 0 ? (
                <p className="mt-1 text-sm text-muted">Пока нет — отзыв оставляют гости, которые здесь жили.</p>
              ) : (
                <>
                  <p className="mt-1 flex items-center gap-1.5">
                    <Icon name="star" size={16} filled className="text-[#E8A33D]" />
                    <b>{formatRating(reviews.reduce((n, x) => n + x.rating, 0) / reviews.length, 1)}</b>
                    <span className="text-sm text-muted">
                      · {reviews.length} {plural(reviews.length, ['отзыв', 'отзыва', 'отзывов'])}
                    </span>
                  </p>
                  <div className="mt-3">
                    <ScoreBars items={scoreAverages(reviews, 'guest').filter((x) => ROOM_SCORE_IDS.includes(x.id))} />
                  </div>
                  <ul className="mt-3 space-y-3">
                    {reviews.slice(0, 3).map((x) => (
                      <ReviewCard key={x.id} r={x} />
                    ))}
                  </ul>
                  {reviews.length > 3 && <p className="mt-2 text-sm text-muted">Ещё {reviews.length - 3} — в разделе «Отзывы» на странице объекта.</p>}
                </>
              )}
            </section>
            {shared.length > 0 && (
              <section>
                <h3 className="font-semibold">На территории</h3>
                <p className="mt-1 text-sm text-muted">{shared.join(' · ')}</p>
              </section>
            )}
          </div>
        </div>

        {/* низ: цена, сколько свободно, выбор — не закрывая окно */}
        <div className="border-t border-line bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {nights && total ? (
                <p className="text-lg font-bold">
                  {formatPrice(total)} <span className="text-sm font-normal text-muted">{unitWord} за {nights} {plural(nights, ['сутки', 'суток', 'суток'])}</span>
                </p>
              ) : (
                <p className="text-lg font-bold">
                  {formatPrice(r.price)} <span className="text-sm font-normal text-muted">{unitWord} / сутки</span>
                </p>
              )}
              {left !== null && (
                <p className={`text-sm font-semibold ${none || left <= 3 ? 'text-coral-text' : 'text-teal-text'}`}>
                  {none ? 'Нет мест на эти даты' : left <= 3 ? `Осталось ${unitsLabel(r, left)}` : `Свободно ${unitsLabel(r, left)}`}
                </p>
              )}
            </div>
            {selectable && !none && (
              <button
                type="button"
                aria-pressed={chosen}
                onClick={() => (chosen ? onClose() : (onPick(1), onClose()))}
                className={`flex h-11 items-center gap-2 rounded-btn px-5 text-sm font-semibold ${chosen ? 'bg-teal text-white' : 'btn-3d bg-coral text-white'}`}
              >
                {chosen && <Icon name="check" size={16} />}
                {chosen ? 'Выбрано — готово' : 'Выбрать'}
              </button>
            )}
          </div>
          {selectable && chosen && (left ?? r.count) > 1 && (
            <div className="mt-2 rounded-btn border border-line px-3">
              <Stepper label={bed ? 'Сколько мест' : 'Сколько номеров'} value={units} min={1} max={left ?? r.count} onChange={(v) => onPick(v)} />
            </div>
          )}
        </div>
      </div>
    </div>
    {/* вне затемнения: иначе нажатие в просмотре фото всплывало бы и закрывало окно номера */}
    {viewer !== null && <PhotoViewer images={images} tones={p.photos} title={r.name} start={viewer} onClose={() => setViewer(null)} />}
    </>
  );
}
