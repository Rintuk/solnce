'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { AmenityId, Property, PropertyType, SearchFilters } from '@solnce/types';
import { PRICE_BOUNDS, filterProperties, formatPrice, plural, priceAt, priceHistogram, priceToT, propertyTypes } from '@solnce/api-client';

/** Ползунок цены: 0..SLIDER, цена — по логарифмической шкале priceAt */
const SLIDER = 1000;
import { Icon, KitIcon } from './Icon';

const TYPE_ICONS: Record<PropertyType, string> = {
  house: 'icon_villa',
  apartment: 'icon_apartment',
  guesthouse: 'icon_hotel',
  villa: 'icon_pool',
  yurt: 'icon_yurt',
  eco: 'icon_eco',
  bungalow: 'icon_bungalow',
};
/** Удобства в фильтре — только главные для гостя (решение 9 декабря 2026); подписи короче, чем у хозяина */
const FILTER_AMENITIES: { id: AmenityId; label: string }[] = [
  { id: 'parking', label: 'Личная парковка' },
  { id: 'air_conditioning', label: 'Кондиционер' },
  { id: 'fast_wifi', label: 'Wi‑Fi' },
  { id: 'bbq_area', label: 'Барбекю-зона' },
  { id: 'beach_first_line', label: 'Пляж, 1-я линия' },
  { id: 'kitchen', label: 'Кухня' },
];

export function countActive(f: SearchFilters): number {
  let n = 0;
  if ((f.priceMin ?? PRICE_BOUNDS.min) > PRICE_BOUNDS.min || (f.priceMax ?? PRICE_BOUNDS.max) < PRICE_BOUNDS.max) n++;
  n += f.types?.length ?? 0;
  n += f.amenities?.length ?? 0;
  if (f.freeCancellation) n++;
  return n;
}

export function FiltersPanel({
  open,
  onClose,
  all,
  filters,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  all: Property[];
  filters: SearchFilters;
  onChange: (f: SearchFilters) => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const hist = useMemo(() => priceHistogram(all), [all]);
  const histMax = Math.max(...hist, 1);
  const count = filterProperties(all, filters).length;
  const min = filters.priceMin ?? PRICE_BOUNDS.min;
  const max = filters.priceMax ?? PRICE_BOUNDS.max;

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  const toggle = <T,>(list: T[] | undefined, v: T): T[] => (list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v]);
  const minPos = Math.round(priceToT(min) * SLIDER);
  const maxPos = Math.round(priceToT(max) * SLIDER);
  const noMin = filters.priceMin == null;
  const noMax = filters.priceMax == null;
  // в самом конце шкалы — «100 000 и дороже»: верхней границы нет
  const priceLabel = `${formatPrice(min)} — ${formatPrice(max)}${noMax ? ' и дороже' : ''}`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 md:items-stretch md:justify-end" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="filters-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full flex-col rounded-t-sheet bg-white md:max-h-none md:w-[440px] md:rounded-none md:rounded-l-sheet"
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 id="filters-title" className="font-display text-2xl font-bold">Фильтры</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Закрыть фильтры" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream">
            <Icon name="close" />
          </button>
        </div>

        <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
          <fieldset>
            <legend className="text-base font-semibold">Цена за сутки</legend>
            <p className="mt-1 text-sm text-muted">
              {priceLabel}
            </p>
            <div className="mt-4 flex h-16 items-end gap-1" aria-hidden="true">
              {hist.map((c, i) => {
                const inRange = ((i + 1) / hist.length) * SLIDER > minPos && (i / hist.length) * SLIDER < maxPos;
                return <div key={i} className={`flex-1 rounded-t ${inRange ? 'bg-teal' : 'bg-line'}`} style={{ height: `${Math.max(8, (c / histMax) * 100)}%` }} />;
              })}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-4">
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                Минимум
                <input
                  type="range"
                  min={0}
                  max={SLIDER}
                  step={1}
                  value={minPos}
                  aria-valuetext={noMin ? 'без минимума' : formatPrice(min)}
                  onChange={(e) => {
                    const pos = Math.min(Number(e.target.value), maxPos - 10);
                    // на краю шкалы — без ограничения, иначе пропали бы объявления дешевле 100 сом
                    onChange({ ...filters, priceMin: pos <= 0 ? undefined : priceAt(pos / SLIDER) });
                  }}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                Максимум
                <input
                  type="range"
                  min={0}
                  max={SLIDER}
                  step={1}
                  value={maxPos}
                  aria-valuetext={noMax ? `${formatPrice(PRICE_BOUNDS.max)} и дороже` : formatPrice(max)}
                  onChange={(e) => {
                    const pos = Math.max(Number(e.target.value), minPos + 10);
                    // в самом конце — «100 000 и дороже»: верхней границы нет
                    onChange({ ...filters, priceMax: pos >= SLIDER ? undefined : priceAt(pos / SLIDER) });
                  }}
                />
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-base font-semibold">Тип жилья</legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {propertyTypes.map((t) => {
                const on = filters.types?.includes(t.id) ?? false;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChange({ ...filters, types: toggle(filters.types, t.id) })}
                    className={`flex h-12 items-center gap-2 rounded-btn border px-3 text-sm font-medium transition ${on ? 'border-teal bg-teal-soft' : 'border-line hover:border-muted'}`}
                  >
                    <KitIcon name={TYPE_ICONS[t.id]} size={22} />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-base font-semibold">Удобства</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {FILTER_AMENITIES.map(({ id, label }) => {
                const on = filters.amenities?.includes(id) ?? false;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChange({ ...filters, amenities: toggle(filters.amenities, id) })}
                    className={`h-10 rounded-full border px-4 text-sm font-medium transition ${on ? 'border-teal bg-teal-soft text-teal-text' : 'border-line hover:border-muted'}`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-base font-semibold">Правила отмены</legend>
            <label className="mt-3 flex min-h-11 cursor-pointer items-center justify-between gap-4 text-sm">
              Бесплатная отмена до заезда
              <input
                type="checkbox"
                checked={!!filters.freeCancellation}
                onChange={(e) => onChange({ ...filters, freeCancellation: e.target.checked })}
                className="h-5 w-5 accent-teal"
              />
            </label>
          </fieldset>
        </div>

        <div className="grid grid-cols-[auto_1fr] gap-3 border-t border-line px-6 py-4">
          <button type="button" onClick={() => onChange({ query: filters.query, category: filters.category })} className="h-12 rounded-btn px-4 text-sm font-semibold underline underline-offset-4">
            Сбросить
          </button>
          <button type="button" onClick={onClose} disabled={count === 0} className="btn-3d h-12 rounded-btn bg-coral text-base font-semibold text-white transition hover:bg-coral-dark disabled:opacity-50">
            {count === 0 ? 'Нет вариантов' : `Показать ${count} ${plural(count, ['вариант', 'варианта', 'вариантов'])}`}
          </button>
        </div>
      </section>
    </div>
  );
}
