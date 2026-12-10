'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { Kapi } from '@/components/kapi/Kapi';
import { useAuth } from '@/lib/auth';
import { fetchPromo, fmtDate, NO_DB, promoEvent, scheduleLabel, takeCoupon, type Promo } from '@/lib/coupons';
import { sb } from '@/lib/db';

/** Акция партнёра: /promo?id=… — условия и кнопка «Получить купон» */
export default function PromoPage() {
  return (
    <Suspense fallback={<p className="py-24 text-center text-muted">Загружаем…</p>}>
      <ById />
    </Suspense>
  );
}

function ById() {
  const id = useSearchParams().get('id') ?? '';
  return <PromoView key={id} id={/^[0-9a-f-]{36}$/i.test(id) ? id : ''} />;
}

function PromoView({ id }: { id: string }) {
  const router = useRouter();
  const { signedIn, loading } = useAuth();
  const [promo, setPromo] = useState<Promo | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) {
      setPromo(null);
      return;
    }
    void fetchPromo(id).then((p) => {
      setPromo(p);
      if (p) promoEvent(p.id, 'view');
    });
  }, [id]);

  if (promo === undefined) return <div className="mx-auto mt-10 h-72 max-w-xl animate-pulse rounded-card bg-white/60" aria-label="Загружаем" />;

  if (!promo)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14 text-center">
        <Kapi pose="empty" height={150} />
        <h1 className="mt-4 font-display text-2xl font-bold">Акция закончилась</h1>
        <p className="mt-2 text-muted">{sb() ? 'Купоны по ней больше не выдаются. Загляните в другие скидки рядом с жильём.' : NO_DB}</p>
        <Link href="/coupons" className="mt-5 font-semibold text-teal-text underline underline-offset-4">
          Мои купоны
        </Link>
      </div>
    );

  const take = async () => {
    setBusy(true);
    setError('');
    const r = await takeCoupon(promo.id);
    setBusy(false);
    if (r.token) router.push(`/coupons?open=${r.token}`);
    else setError(r.error ?? 'Не получилось');
  };
  const pct = Math.max(4, Math.round((promo.left / promo.total) * 100));

  return (
    <div className="mx-auto max-w-xl px-4 pb-32 pt-4 md:pb-12">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => router.back()} aria-label="Назад" className="flex h-11 w-11 items-center justify-center rounded-btn border border-line bg-white">
          <Icon name="back" size={20} />
        </button>
        <span className="rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold text-muted">Реклама</span>
      </div>

      <div className="relative mt-3 flex h-48 items-center overflow-hidden rounded-card bg-teal-soft px-5">
        <p className="relative z-10 max-w-[62%] font-display text-3xl font-bold leading-tight text-coral-text md:text-4xl">{promo.offer}</p>
        <Kapi pose="discount" height={170} className="absolute -bottom-2 right-1" priority />
      </div>

      <p className="mt-5 text-sm font-semibold text-teal-text">
        {promo.partner}
        {promo.city ? ` · ${promo.city}` : ''}
      </p>
      <h1 className="mt-1 font-display text-2xl font-bold leading-tight">{promo.offer}</h1>

      <ul className="mt-4 space-y-2.5 rounded-card border border-line bg-white p-4 text-sm leading-snug">
        {promo.terms && (
          <li className="flex gap-2.5">
            <Icon name="check" size={18} className="mt-px shrink-0 text-teal" />
            <span>{promo.terms}</span>
          </li>
        )}
        <li className="flex gap-2.5">
          <Icon name="calendar" size={18} className="mt-px shrink-0 text-teal" />
          <span>
            {scheduleLabel(promo.days, promo.hourFrom, promo.hourTo)} · акция до {fmtDate(`${promo.ends}T12:00:00Z`)}
          </span>
        </li>
        <li className="flex gap-2.5">
          <Icon name="card" size={18} className="mt-px shrink-0 text-teal" />
          <span>
            Купон действует {promo.couponDays} {promo.couponDays === 1 ? 'день' : promo.couponDays < 5 ? 'дня' : 'дней'} после получения
          </span>
        </li>
      </ul>

      <div className="mt-4">
        <div className="flex justify-between text-sm text-muted">
          <span>Осталось купонов</span>
          <span className="font-semibold text-ink">
            {promo.left} из {promo.total}
          </span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-teal" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-cream/95 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:static md:mt-6 md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto max-w-xl">
          {error && <p className="mb-2 text-center text-sm font-semibold text-coral-text">{error}</p>}
          {!loading && !signedIn ? (
            <Link
              href={`/login?next=${encodeURIComponent(`/promo?id=${promo.id}`)}`}
              className="btn-3d flex h-14 items-center justify-center rounded-btn bg-coral text-lg font-bold text-white"
            >
              Войти и получить купон
            </Link>
          ) : (
            <button type="button" onClick={take} disabled={busy || loading} className="btn-3d flex h-14 w-full items-center justify-center rounded-btn bg-coral text-lg font-bold text-white disabled:opacity-60">
              {busy ? 'Получаем…' : 'Получить купон'}
            </button>
          )}
          <p className="mt-2 text-center text-xs text-muted">Акцию проводит {promo.partner}. Купон бесплатный.</p>
        </div>
      </div>
    </div>
  );
}
