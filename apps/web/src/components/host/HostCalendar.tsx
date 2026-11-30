'use client';

import { useState } from 'react';
import { toISODate } from '@solnce/api-client';
import { Icon } from '@/components/Icon';

const WEEK = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
/** На сколько месяцев вперёд можно отмечать занятость */
const AHEAD = 12;

/**
 * Календарь занятости для хозяина: нажатие отмечает день занятым или снимает отметку.
 * Прошедшие дни недоступны.
 */
export function HostCalendar({ blocked, onChange }: { blocked: string[]; onChange: (next: string[]) => void }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [offset, setOffset] = useState(0);
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // понедельник — первый
  const set = new Set(blocked);

  const toggle = (iso: string) => {
    const next = new Set(set);
    if (next.has(iso)) next.delete(iso);
    else next.add(iso);
    onChange([...next].sort());
  };

  const monthIsos = Array.from({ length: daysInMonth }, (_, i) => toISODate(new Date(first.getFullYear(), first.getMonth(), i + 1)));
  const futureIsos = monthIsos.filter((iso) => iso >= toISODate(today));
  const allBlocked = futureIsos.length > 0 && futureIsos.every((d) => set.has(d));

  return (
    <div>
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Предыдущий месяц" disabled={offset === 0} onClick={() => setOffset((o) => o - 1)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-cream disabled:opacity-30">
          <Icon name="back" size={18} />
        </button>
        <p className="font-semibold" aria-live="polite">
          {MONTHS[first.getMonth()]} {first.getFullYear()}
        </p>
        <button type="button" aria-label="Следующий месяц" disabled={offset >= AHEAD - 1} onClick={() => setOffset((o) => o + 1)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-cream disabled:opacity-30">
          <Icon name="chevron" size={18} />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted">
        {WEEK.map((w) => (
          <span key={w} className="py-1">
            {w}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: lead }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {monthIsos.map((iso, i) => {
          const past = iso < toISODate(today);
          const on = set.has(iso);
          return (
            <button
              key={iso}
              type="button"
              disabled={past}
              aria-pressed={on}
              aria-label={`${new Date(first.getFullYear(), first.getMonth(), i + 1).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}${on ? ', занято' : ''}`}
              onClick={() => toggle(iso)}
              className={`aspect-square rounded-xl text-sm font-semibold transition ${
                past ? 'text-ink/25' : on ? 'bg-coral text-white line-through decoration-white/70' : 'bg-white hover:bg-teal-soft'
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-3 text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-coral" /> занято
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-line bg-white" /> свободно
          </span>
        </span>
        <button
          type="button"
          disabled={futureIsos.length === 0}
          onClick={() => {
            const next = new Set(set);
            futureIsos.forEach((d) => (allBlocked ? next.delete(d) : next.add(d)));
            onChange([...next].sort());
          }}
          className="h-9 rounded-full px-3 font-semibold text-teal-text hover:bg-teal-soft"
        >
          {allBlocked ? 'Освободить месяц' : 'Занять весь месяц'}
        </button>
      </div>
    </div>
  );
}
