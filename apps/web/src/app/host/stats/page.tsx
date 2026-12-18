'use client';

import { useLayoutEffect, useMemo, useState } from 'react';
import type { Period } from '@solnce/types';
import { formatNumber } from '@solnce/api-client';
import { computeStats, deltaLabel } from '@/lib/stats';
import { useViews } from '@/lib/views';
import { useApp } from '@/lib/store';
import { ViewsChart } from '@/components/ViewsChart';
import { HostShell } from '@/components/host/HostShell';
import { Kpi } from '@/components/host/HostCards';
import { useOwnListings } from '@/lib/useOwnListings';

const PERIODS: { id: Period; label: string; compare: string }[] = [
  { id: '7d', label: '7 дней', compare: 'к прошлой неделе' },
  { id: '30d', label: '30 дней', compare: 'к прошлому месяцу' },
  { id: 'season', label: 'Сезон', compare: 'к прошлому сезону' },
  { id: 'year', label: 'Год', compare: 'к прошлому году' },
];

/** Статистика хозяина (бесплатная версия): просмотры, запросы, ответы, оценки — без денег */
export default function HostStatsPage() {
  const [period, setPeriod] = useState<Period>('30d');
  const cmp = PERIODS.find((p) => p.id === period)!.compare;
  const { items } = useOwnListings();
  const views = useViews();
  const { bookings } = useApp();
  // «сейчас» берём уже в браузере (до первой отрисовки): при сборке страницы дата другая, иначе React ругается на несовпадение (#418)
  const [now, setNow] = useState<number | null>(null);
  useLayoutEffect(() => setNow(Date.now()), []);
  // настоящие цифры: просмотры объявлений этого хозяина и запросы к ним
  const s = useMemo(
    () => computeStats(items.map((i) => i.id), views, bookings, period, items.map((i) => i.property.rating), now ?? 0),
    [items, views, bookings, period, now],
  );
  const shown = items.filter((i) => i.status !== 'draft');
  const maxViews = Math.max(1, ...shown.map((h) => h.views));

  return (
    <HostShell title="Статистика" subtitle="Как гости находят ваше жильё">
      <div role="group" aria-label="Период" className="mt-5 flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={period === p.id}
            onClick={() => setPeriod(p.id)}
            className={`h-10 rounded-full px-4 text-sm font-semibold ${period === p.id ? 'bg-ink text-white' : 'border border-line bg-white hover:border-muted'}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <section aria-label="Ключевые показатели" className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon="search" label="Просмотры" value={formatNumber(s.views)} delta={deltaLabel(s.viewsDelta)} note={cmp} />
        <Kpi icon="chat" label="Запросы на бронь" value={String(s.requests)} delta={deltaLabel(s.requestsDelta, '')} note={cmp} />
        <Kpi
          icon="check"
          label="Ответили на запросы"
          value={s.responseRate == null ? '—' : `${s.responseRate}%`}
          note={s.responseRate == null ? 'Запросов за период нет' : 'Быстрые ответы поднимают в поиске'}
          bar={s.responseRate ?? undefined}
        />
        <Kpi icon="star" label="Оценка гостей" value={s.guestRating == null ? '—' : s.guestRating.toString().replace('.', ',')} note={s.guestRating == null ? 'Отзывов пока нет' : 'средняя по отзывам'} />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="rounded-card bg-white p-5 shadow-soft">
          {now !== null && <ViewsChart data={s.chart} />}
        </section>

        <section className="rounded-card bg-white p-5 shadow-soft">
          <h2 className="font-display text-xl font-bold">По объектам</h2>
          <p className="mt-1 text-sm text-muted">Просмотры и запросы каждого объявления</p>
          <ul className="mt-4 space-y-4">
            {shown.length === 0 && <li className="text-sm text-muted">Опубликуйте объявление — здесь появятся его просмотры и запросы.</li>}
            {shown.map((h) => {
              const p = h.property;
              return (
                <li key={h.id}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-semibold">{p.title}</span>
                    <span className="shrink-0 tabular-nums text-muted">
                      {formatNumber(h.views)} · {h.requests} запр.
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
                    <div className="h-full rounded-full bg-teal" style={{ width: `${Math.round((h.views / maxViews) * 100)}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </HostShell>
  );
}
