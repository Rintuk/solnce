'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Icon } from '@/components/Icon';
import { Kapi } from '@/components/kapi/Kapi';
import { promoEvent, scheduleLabel, usePromos } from '@/lib/coupons';

/**
 * Карточки акций партнёров «Рядом с жильём»: на странице объекта и в поездках.
 * Не больше двух; нет акций — ничего не показываем.
 */
export function PromoCards({ city, title = 'Скидки рядом', max = 2 }: { city?: string; title?: string; max?: number }) {
  const { promos } = usePromos(city);
  const list = promos.slice(0, max);
  useEffect(() => {
    list.forEach((p) => promoEvent(p.id, 'view'));
  }, [list.map((p) => p.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list.length) return null;
  return (
    <section aria-label={title}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">{title}</h2>
        <span className="text-xs font-semibold text-muted">Реклама</span>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {list.map((p) => (
          <Link
            key={p.id}
            href={`/promo?id=${p.id}`}
            onClick={() => promoEvent(p.id, 'click')}
            className="relative flex items-center gap-3 overflow-hidden rounded-card bg-teal-soft p-4 transition hover:-translate-y-0.5"
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-teal-text">{p.partner}</p>
              <p className="mt-0.5 font-display text-lg font-semibold leading-snug">{p.offer}</p>
              <p className="mt-1 text-xs text-muted">{scheduleLabel(p.days, p.hourFrom, p.hourTo)}</p>
              <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-coral-text">
                Получить купон <Icon name="chevron" size={16} />
              </span>
            </div>
            <Kapi pose="discount" height={88} className="shrink-0" />
          </Link>
        ))}
      </div>
    </section>
  );
}
