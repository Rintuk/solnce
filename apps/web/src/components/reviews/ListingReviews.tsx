'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import type { Property } from '@solnce/types';
import { getReviews, plural } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { ReviewCard, ScoreBars } from '@/components/reviews/Reviews';
import { useAuth } from '@/lib/auth';
import { formatRating, scoreAverages, useListingReviews } from '@/lib/reviews';

/** «Номер: Стандарт» — в каком номере жил гость */
const roomTag = (p: Property, id?: string | null) => {
  const r = id ? p.rooms?.find((x) => x.id === id) : undefined;
  return r ? `${r.kind === 'bed' ? 'Место' : 'Номер'}: ${r.name}` : undefined;
};

/** Адрес страницы со всеми отзывами объявления */
export const allReviewsHref = (id: string) => `/property/reviews?id=${encodeURIComponent(id)}`;

/**
 * Отзывы гостей об объявлении: настоящие из базы (и тестовые из браузера) + отзывы примеров витрины.
 * limit — сколько показать (на странице объекта — 1, остальные по кнопке «Все отзывы»).
 */
export function ListingReviews({ p, mine, limit }: { p: Property; mine: boolean; limit?: number }) {
  const { items, reply } = useListingReviews(p.id);
  const { user } = useAuth();
  const mock = useMemo(() => getReviews(p.id), [p.id]);
  const bars = useMemo(() => scoreAverages(items, 'guest'), [items]);
  const count = mock.length ? p.reviewsCount + items.length : Math.max(p.reviewsCount, items.length);
  const avg = mock.length || p.rating > 0 ? p.rating : items.length ? items.reduce((s, r) => s + r.rating, 0) / items.length : 0;
  // сначала настоящие отзывы, затем примеры
  const all = [...items.map((r) => ({ kind: 'db' as const, r })), ...mock.map((m) => ({ kind: 'mock' as const, m }))];
  const shown = limit ? all.slice(0, limit) : all;
  const more = all.length - shown.length;

  if (!all.length) {
    return (
      <section>
        <h2 className="font-display text-2xl font-bold">Отзывы</h2>
        <p className="mt-2 text-sm text-muted">Отзывов пока нет — объявление новое. Отзыв могут оставить только гости, которые здесь жили.</p>
      </section>
    );
  }
  return (
    <section>
      <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
        <Icon name="star" filled className="text-[#E8A33D]" /> {formatRating(avg)} · {count} {plural(count, ['отзыв', 'отзыва', 'отзывов'])}
      </h2>
      {bars.length > 0 && (
        <div className="mt-4">
          <ScoreBars items={bars} />
        </div>
      )}
      <ul className={`mt-5 grid gap-4 ${limit ? '' : 'md:grid-cols-2'}`}>
        {shown.map((x) =>
          x.kind === 'db' ? (
            <ReviewCard key={x.r.id} r={x.r} tag={roomTag(p, x.r.room_id)} canReply={mine && !!user && x.r.target_id === user.id} onReply={(text) => reply(x.r.id, text)} />
          ) : (
            <li key={x.m.id} className="rounded-card bg-white p-5 shadow-soft">
              <p className="font-semibold">{x.m.author}</p>
              <p className="text-xs text-muted">{x.m.date}</p>
              <p className="mt-2 text-sm leading-relaxed">{x.m.text}</p>
            </li>
          ),
        )}
      </ul>
      {more > 0 && (
        <Link href={allReviewsHref(p.id)} className="btn-3d-light mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-btn border border-line bg-white font-semibold hover:border-muted sm:w-auto sm:px-6">
          {/* у примеров витрины текстов меньше, чем в счётчике — тогда без числа */}
          {all.length === count ? `Все отзывы (${count})` : 'Все отзывы'}
          <Icon name="chevron" size={18} />
        </Link>
      )}
    </section>
  );
}
