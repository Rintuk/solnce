'use client';

import { useMemo, useState } from 'react';
import type { Property } from '@solnce/types';
import {
  MONTHS_GENITIVE,
  MONTHS_NOMINATIVE,
  WEEKDAYS_SHORT,
  fromISODate,
  getBlockedDates,
  monthGrid,
  rangeIsFree,
  startOfToday,
  toISODate,
} from '@solnce/api-client';
import { Icon } from './Icon';

export interface Range {
  checkIn: string | null;
  checkOut: string | null;
}


export function Calendar({
  property,
  value,
  onChange,
  months = 2,
}: {
  property: Property;
  value: Range;
  onChange: (r: Range) => void;
  months?: number;
}) {
  const today = startOfToday();
  const todayIso = toISODate(today);
  const blocked = useMemo(() => getBlockedDates(property.id), [property.id]);
  const initial = value.checkIn ? fromISODate(value.checkIn) : today;
  const [offset, setOffset] = useState(Math.max(0, (initial.getFullYear() - today.getFullYear()) * 12 + initial.getMonth() - today.getMonth()));
  const [hint, setHint] = useState<string | null>(null);

  const pick = (iso: string) => {
    setHint(null);
    const { checkIn, checkOut } = value;
    if (!checkIn || checkOut || iso <= checkIn) {
      if (blocked.has(iso)) {
        setHint('Эта ночь занята — выберите другую дату заезда.');
        return;
      }
      onChange({ checkIn: iso, checkOut: null });
      return;
    }
    if (!rangeIsFree(property.id, checkIn, iso)) {
      setHint('В выбранном диапазоне есть занятые даты. Выберите другие.');
      onChange({ checkIn: iso, checkOut: null });
      return;
    }
    onChange({ checkIn, checkOut: iso });
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOffset((o) => Math.max(0, o - 1))}
          disabled={offset === 0}
          aria-label="Предыдущий месяц"
          className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream disabled:opacity-30"
        >
          <Icon name="back" />
        </button>
        <span className="text-sm text-muted">Нажмите дату заезда, затем выезда</span>
        <button type="button" onClick={() => setOffset((o) => Math.min(10, o + 1))} aria-label="Следующий месяц" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream">
          <Icon name="chevron" />
        </button>
      </div>

      <div className={`mt-2 grid gap-8 ${months > 1 ? 'md:grid-cols-2' : ''}`}>
        {Array.from({ length: months }, (_, m) => {
          const d = new Date(today.getFullYear(), today.getMonth() + offset + m, 1);
          const cells = monthGrid(d.getFullYear(), d.getMonth());
          return (
            <div key={m} className={m > 0 ? 'hidden md:block' : ''}>
              <h3 className="mb-2 text-center font-semibold">
                {MONTHS_NOMINATIVE[d.getMonth()]} {d.getFullYear()}
              </h3>
              <div className="grid grid-cols-7 text-center text-xs font-medium text-muted">
                {WEEKDAYS_SHORT.map((w) => (
                  <span key={w} className="py-1">
                    {w}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-y-1">
                {cells.map((cell, i) => {
                  if (!cell) return <span key={i} />;
                  const iso = toISODate(cell);
                  const past = iso < todayIso;
                  const isBlocked = blocked.has(iso);
                  // утром занятого дня можно выехать: ночь перед ним свободна
                  const asCheckOut = !!value.checkIn && !value.checkOut && iso > value.checkIn && rangeIsFree(property.id, value.checkIn, iso);
                  const disabled = past || (isBlocked && !asCheckOut);
                  const edge = iso === value.checkIn || iso === value.checkOut;
                  const inRange = value.checkIn && value.checkOut && iso > value.checkIn && iso < value.checkOut;
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={disabled}
                      onClick={() => pick(iso)}
                      aria-pressed={!!edge}
                      aria-label={`${cell.getDate()} ${MONTHS_GENITIVE[cell.getMonth()]}${isBlocked ? ', занято' : ''}`}
                      className={`flex h-12 flex-col items-center justify-center rounded-xl text-sm transition ${
                        edge
                          ? 'bg-teal font-bold text-white'
                          : inRange
                            ? 'rounded-none bg-teal-soft text-ink'
                            : disabled
                              ? 'text-[#A9B6B8] line-through'
                              : 'bg-white hover:ring-2 hover:ring-teal'
                      }`}
                    >
                      <span className="leading-none">{cell.getDate()}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {hint && (
        <p role="alert" className="mt-3 rounded-btn bg-coral-soft px-3 py-2 text-sm text-coral-text">
          {hint}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-line bg-white" />Свободно</span>
        <span className="flex items-center gap-1.5"><span className="line-through">12</span>Занято</span>
      </div>
    </div>
  );
}
