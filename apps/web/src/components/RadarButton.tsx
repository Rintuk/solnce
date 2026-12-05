'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { SearchFilters } from '@solnce/types';
import { Icon } from '@/components/Icon';
import { BudgetInput, parseBudget } from '@/components/BudgetInput';
import { useRole } from '@/lib/auth';
import { cleanFilters, findSameRadar, hasCriteria, radarTitle, useRadars } from '@/lib/radars';

/**
 * «Включить радар» на текущий поиск (только гостям). Если такой радар уже есть — показываем, что он следит.
 * empty — вариант для «Ничего не нашлось»: крупнее и с объяснением.
 */
export function RadarButton({ filters, empty = false }: { filters: SearchFilters; empty?: boolean }) {
  const role = useRole();
  const { items, ready, create } = useRadars();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [budget, setBudget] = useState('');
  if (role !== 'guest' || !ready || !hasCriteria(filters)) return null;

  // тот же поиск (место, даты, гости, тип, удобства) — бюджет не считаем отличием
  const existing = findSameRadar(items, filters);

  const on = async () => {
    setBusy(true);
    setError(null);
    const b = parseBudget(budget);
    const r = await create(b ? { ...filters, priceMax: b } : filters);
    setBusy(false);
    if (r.error) setError(r.error);
  };

  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-card ${existing ? 'bg-teal-soft' : 'bg-white'} px-4 py-3 shadow-soft ${empty ? 'mt-5 justify-center text-center' : ''}`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-teal-text">
        <Icon name="radar" size={20} />
      </span>
      <div className={`min-w-0 flex-1 ${empty ? 'basis-full sm:basis-auto' : ''}`}>
        {existing ? (
          <>
            <p className="font-semibold">{existing.active ? 'Радар следит за этим поиском' : 'Радар на этот поиск выключен'}</p>
            <p className="text-sm text-ink/80">{existing.active ? 'Пришлю уведомление о новом жилье, свободных датах и снижении цены' : 'Включи — и я снова буду следить'}</p>
          </>
        ) : (
          <>
            <p className="font-semibold">{empty ? 'Включи радар — сообщу, как только появится' : 'Не нашёл подходящее?'}</p>
            <p className="truncate text-sm text-ink/80">Радар «{radarTitle(cleanFilters(filters))}» пришлёт уведомление</p>
          </>
        )}
        {!existing && (
          <div className={`mt-2 ${empty ? 'flex justify-center' : ''}`}>
            <BudgetInput value={budget} onChange={setBudget} id={empty ? 'radar-budget-empty' : 'radar-budget'} />
          </div>
        )}
        {error && <p className="mt-1 text-sm font-medium text-coral-text">{error}</p>}
      </div>
      {existing && !existing.active ? (
        <button type="button" disabled={busy} onClick={() => void on()} className="btn-3d-teal flex h-10 items-center gap-2 rounded-full bg-teal px-4 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? 'Включаем…' : 'Включить снова'}
        </button>
      ) : existing ? (
        <Link href="/radar" className="flex h-10 items-center rounded-full border border-line bg-white px-4 text-sm font-semibold hover:border-ink">
          Мои радары
        </Link>
      ) : (
        <button type="button" disabled={busy} onClick={() => void on()} className="btn-3d-teal flex h-10 items-center gap-2 rounded-full bg-teal px-4 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? 'Включаем…' : 'Включить радар'}
        </button>
      )}
    </div>
  );
}
