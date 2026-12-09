'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SearchFilters } from '@solnce/types';
import { addDays, formatRange, fromISODate, plural, startOfToday, toISODate } from '@solnce/api-client';
import { Icon, type IconName } from './Icon';
import { TactileButton } from './TactileButton';
import { Watercolor } from './Watercolor';

const PILL =
  'flex h-[50px] w-full items-center gap-2.5 rounded-full border border-[#DCE6EA] bg-white dark:border-line pl-1.5 pr-4 text-left sm:h-[58px] sm:gap-3 sm:pl-2 sm:pr-5 shadow-[0_6px_16px_rgba(10,47,53,0.08)] transition focus-within:border-teal hover:border-[#C5D6DC]';

/** Объёмный круглый медальон с иконкой */
function Medal({ icon }: { icon: IconName }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-teal-text sm:h-11 sm:w-11 shadow-[0_4px_10px_rgba(10,47,53,0.14),inset_0_-2px_0_rgba(10,47,53,0.05)]">
      <Icon name={icon} size={20} strokeWidth={2.1} />
    </span>
  );
}

/** Гостей в поиске: по умолчанию 1, шаг 1 */
const GUESTS_MIN = 1;
const GUESTS_MAX = 20;

/** Блок поиска: акварельная подложка и белые «таблетки» с медальонами */
export function SearchPanel({ filters, onChange, onSubmit }: { filters: SearchFilters; onChange: (f: SearchFilters) => void; onSubmit: () => void }) {
  const [datesOpen, setDatesOpen] = useState(false);
  const datesRef = useRef<HTMLDivElement>(null);
  const today = toISODate(startOfToday());
  const guests = Math.min(GUESTS_MAX, Math.max(GUESTS_MIN, filters.guests ?? GUESTS_MIN));
  const setGuests = (n: number) => onChange({ ...filters, guests: Math.min(GUESTS_MAX, Math.max(GUESTS_MIN, n)) });
  const hasDates = !!(filters.checkIn && filters.checkOut && filters.checkOut > filters.checkIn);

  useEffect(() => {
    if (!datesOpen) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !datesRef.current?.contains(e.target as Node)) setDatesOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [datesOpen]);

  return (
    <div className="relative">
      <Watercolor className="-left-[12%] -top-[22%] h-[144%] w-[124%] lg:hidden dark:opacity-25" />
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setDatesOpen(false);
          onSubmit();
        }}
        className="relative flex flex-col gap-2 rounded-[24px] border border-white/90 bg-white/55 p-2.5 shadow-[0_10px_30px_rgba(10,47,53,0.08)] backdrop-blur-[2px] sm:gap-3 sm:p-5 lg:flex-row lg:items-center lg:gap-3 lg:rounded-full lg:bg-white/85 lg:p-2.5 lg:shadow-[0_20px_50px_rgba(10,47,53,0.25)] lg:backdrop-blur-md"
      >
        <label className={`${PILL} lg:flex-[1.25]`}>
          <Medal icon="search" />
          <span className="sr-only">Поиск места</span>
          <input
            value={filters.query ?? ''}
            onChange={(e) => onChange({ ...filters, query: e.target.value })}
            placeholder="Поиск места"
            className="h-full min-w-0 flex-1 bg-transparent text-base font-medium sm:text-[17px] text-ink outline-none placeholder:font-normal placeholder:text-muted"
          />
        </label>

        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3 lg:flex-[1.75]">
          <div ref={datesRef} className="relative">
            <button type="button" aria-expanded={datesOpen} aria-haspopup="dialog" onClick={() => setDatesOpen((v) => !v)} className={PILL}>
              <Medal icon="calendar" />
              <span className="min-w-0 truncate text-[15px] sm:text-[17px]">
                <span className="font-medium text-ink">Даты</span>
                <span className="text-muted"> • {hasDates ? formatRange(filters.checkIn!, filters.checkOut!) : 'Выбрать'}</span>
              </span>
            </button>
            {datesOpen && (
              <div role="dialog" aria-label="Даты поездки" className="absolute left-0 right-0 top-[58px] z-30 sm:top-[66px] rounded-[22px] border border-line bg-white p-4 shadow-soft sm:right-auto sm:w-[340px]">
                <div className="grid grid-cols-2 gap-3">
                  <DateField
                    label="Заезд"
                    value={filters.checkIn ?? ''}
                    min={today}
                    onChange={(v) => {
                      const out = filters.checkOut && filters.checkOut > v ? filters.checkOut : toISODate(addDays(fromISODate(v), 3));
                      onChange({ ...filters, checkIn: v || null, checkOut: v ? out : filters.checkOut });
                    }}
                  />
                  <DateField
                    label="Выезд"
                    value={filters.checkOut ?? ''}
                    min={filters.checkIn || today}
                    onChange={(v) => onChange({ ...filters, checkOut: v || null })}
                  />
                </div>
                <p className="mt-3 text-xs text-muted">Покажем только жильё, свободное на эти даты.</p>
                <div className="mt-3 flex justify-between gap-2">
                  <button type="button" onClick={() => onChange({ ...filters, checkIn: null, checkOut: null })} className="h-11 rounded-btn px-3 text-sm font-semibold underline underline-offset-4">
                    Сбросить
                  </button>
                  <button type="button" onClick={() => setDatesOpen(false)} className="btn-3d-ink h-11 rounded-btn bg-ink px-5 text-sm font-semibold text-white">
                    Готово
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className={PILL} role="group" aria-label="Количество гостей">
            <Medal icon="users" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink sm:text-[17px]" aria-live="polite">
              {guests} {plural(guests, ['гость', 'гостя', 'гостей'])}
            </span>
            <div className="-mr-2.5 flex items-center gap-1.5 sm:-mr-3 sm:gap-2">
              <StepButton label="Меньше гостей" disabled={guests <= GUESTS_MIN} onClick={() => setGuests(guests - 1)}>
                −
              </StepButton>
              <StepButton label="Больше гостей" disabled={guests >= GUESTS_MAX} onClick={() => setGuests(guests + 1)}>
                +
              </StepButton>
            </div>
          </div>
        </div>

        <SubmitButton>Найти</SubmitButton>
      </form>
    </div>
  );
}

/** Круглая кнопка «−»/«+» */
function StepButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DCE6EA] bg-white text-xl sm:h-10 sm:w-10 font-semibold leading-none text-ink shadow-[0_3px_8px_rgba(10,47,53,0.1)] transition hover:border-teal active:scale-90 disabled:opacity-35 disabled:shadow-none"
    >
      {children}
    </button>
  );
}

function DateField({ label, value, min, onChange }: { label: string; value: string; min: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
      {label}
      <input type="date" value={value} min={min} onChange={(e) => onChange(e.target.value)} className="h-11 rounded-btn border border-line px-2 text-[15px] font-medium text-ink outline-none focus:border-teal" />
    </label>
  );
}

function SubmitButton({ children }: { children: ReactNode }) {
  return (
    <TactileButton type="submit" className="mx-auto mt-0.5 h-[50px]! max-w-[260px] sm:mt-1 sm:h-[60px]! sm:max-w-[280px] lg:mx-0 lg:mt-0 lg:h-[58px]! lg:w-[170px]! lg:shrink-0">
      {children}
    </TactileButton>
  );
}
