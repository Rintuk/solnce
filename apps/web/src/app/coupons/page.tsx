'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { Kapi } from '@/components/kapi/Kapi';
import { QrCode } from '@/components/coupons/QrCode';
import { useAuth } from '@/lib/auth';
import { fmtDate, fmtDateTime, leftLabel, NO_DB, prettyCode, redeemUrl, scheduleLabel, useMyCoupons, type MyCoupon } from '@/lib/coupons';
import { sb } from '@/lib/db';

/** «Мои купоны»: активные, погашенные, сгоревшие; ?open=<token> — сразу показать купон с QR */
export default function CouponsPage() {
  return (
    <Suspense fallback={<p className="py-24 text-center text-muted">Загружаем…</p>}>
      <Coupons />
    </Suspense>
  );
}

type Tab = 'issued' | 'redeemed' | 'expired';

function Coupons() {
  const router = useRouter();
  const open = useSearchParams().get('open');
  const { signedIn, loading } = useAuth();
  const { coupons, ready, reload } = useMyCoupons();
  const [tab, setTab] = useState<Tab>('issued');
  const shown = open ? coupons.find((c) => c.token === open) : undefined;
  // пока купон открыт — каждые 5 секунд проверяем, не погасил ли его официант
  useEffect(() => {
    if (!open) return;
    const t = setInterval(reload, 5000);
    return () => clearInterval(t);
  }, [open, reload]);

  if (!loading && !signedIn)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14 text-center">
        <Kapi pose="discount" height={150} />
        <h1 className="mt-4 font-display text-2xl font-bold">Мои купоны</h1>
        <p className="mt-2 text-muted">Войдите, чтобы получать купоны партнёров и видеть их здесь.</p>
        <Link href="/login?next=/coupons" className="btn-3d mt-5 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
          Войти
        </Link>
      </div>
    );

  const list = coupons.filter((c) => c.status === tab);
  const count = (t: Tab) => coupons.filter((c) => c.status === t).length;
  const tabs: { id: Tab; label: string }[] = [
    { id: 'issued', label: `Активные${count('issued') ? ` · ${count('issued')}` : ''}` },
    { id: 'redeemed', label: 'Погашенные' },
    { id: 'expired', label: 'Сгоревшие' },
  ];

  return (
    <div className="mx-auto max-w-xl px-4 pb-28 pt-4 md:pb-12">
      <div className="flex items-center gap-3">
        <Link href="/profile" aria-label="Назад" className="flex h-11 w-11 items-center justify-center rounded-btn border border-line bg-white">
          <Icon name="back" size={20} />
        </Link>
        <h1 className="font-display text-3xl font-bold">Мои купоны</h1>
      </div>

      <div role="tablist" className="mt-4 flex gap-1 rounded-btn border border-line bg-white p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`h-10 flex-1 rounded-[10px] text-[13px] font-semibold transition ${tab === t.id ? 'bg-ink text-white dark:bg-teal dark:text-[#0A2F35]' : 'text-muted'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!ready ? (
        <div className="mt-4 h-24 animate-pulse rounded-card bg-white/60" />
      ) : !sb() ? (
        <p className="mt-6 text-center text-muted">{NO_DB}</p>
      ) : list.length === 0 ? (
        <div className="flex flex-col items-center pt-10 text-center">
          <Kapi pose={tab === 'issued' ? 'search' : 'empty'} height={140} />
          <p className="mt-3 font-display text-xl font-semibold">
            {tab === 'issued' ? 'Активных купонов нет' : tab === 'redeemed' ? 'Погашенных пока нет' : 'Сгоревших купонов нет'}
          </p>
          <p className="mt-1 max-w-xs text-sm text-muted">
            {tab === 'issued' ? 'Скидки партнёров появляются на странице жилья и в ваших поездках.' : 'Здесь будет история купонов.'}
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {list.map((c) => (
            <li key={c.id}>
              <CouponRow c={c} onOpen={() => router.push(`/coupons?open=${c.token}`)} />
            </li>
          ))}
        </ul>
      )}
      {tab === 'issued' && list.length > 0 && <p className="mx-1 mt-4 text-sm text-muted">Нажмите на купон, чтобы показать QR официанту.</p>}

      {shown && (
        <CouponScreen
          c={shown}
          onClose={() => {
            reload();
            router.replace('/coupons');
          }}
        />
      )}
    </div>
  );
}

function CouponRow({ c, onOpen }: { c: MyCoupon; onOpen: () => void }) {
  const body = (
    <>
      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-btn bg-teal-soft text-teal-text">
        {c.status === 'redeemed' ? <Kapi pose="hooray" height={56} /> : <QrGlyph />}
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block font-semibold">{c.offer}</span>
        <span className="block text-sm text-muted">{c.partner}</span>
        {c.status === 'issued' &&
          (() => {
            const l = leftLabel(c.expiresAt);
            return (
              <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${l.soon ? 'bg-coral-soft text-coral-text' : 'bg-teal-soft text-teal-text'}`}>{l.text}</span>
            );
          })()}
        {c.status === 'redeemed' && c.redeemedAt && (
          <span className="mt-1 block text-xs font-semibold text-teal-text">
            Погашен {fmtDateTime(c.redeemedAt)}
            {c.point ? ` · ${c.point}` : ''}
          </span>
        )}
        {c.status === 'expired' && <span className="mt-1 block text-xs text-muted">Сгорел {fmtDate(c.expiresAt)}</span>}
      </span>
      {c.status === 'issued' && <Icon name="chevron" size={18} className="text-muted" />}
    </>
  );
  const cls = 'flex w-full items-center gap-3.5 rounded-card border border-line bg-white p-3.5';
  return c.status === 'issued' ? (
    <button type="button" onClick={onOpen} className={`${cls} transition hover:border-teal`}>
      {body}
    </button>
  ) : (
    <div className={`${cls} ${c.status === 'expired' ? 'opacity-70' : ''}`}>{body}</div>
  );
}

function QrGlyph() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2" />
    </svg>
  );
}

/** Купон на весь экран: QR, код, «живая» полоска (часы, Капи, имя) против скриншотов */
function CouponScreen({ c, onClose }: { c: MyCoupon; onClose: () => void }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    // экран не гаснет, пока купон открыт
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    void nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      clearInterval(t);
      void lock?.release().catch(() => {});
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  const time = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <div role="dialog" aria-modal="true" aria-label={`Купон: ${c.offer}`} className="stay-light fixed inset-0 z-[60] overflow-y-auto bg-[#0A2F35]">
      <div className="mx-auto flex min-h-full max-w-[420px] flex-col gap-3 px-4 pb-6 pt-[max(14px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <button type="button" onClick={onClose} aria-label="Закрыть" className="flex h-11 w-11 items-center justify-center rounded-btn bg-white/15 text-white">
            <Icon name="close" size={20} />
          </button>
          <span className="text-xs text-[#CFE3E0]">Прибавьте яркость экрана</span>
        </div>

        <div className="overflow-hidden rounded-sheet bg-white text-[#0A2F35]">
          <div className="px-5 pb-3 pt-5 text-center">
            <p className="text-sm font-semibold text-[#00796B]">{c.partner}</p>
            <h2 className="font-display text-2xl font-bold leading-tight">{c.offer}</h2>
          </div>
          {c.status === 'issued' ? (
            <>
              <div className="flex justify-center px-4 pb-2">
                <div className="rounded-2xl border border-[#E6DFD3] p-2">
                  <QrCode value={redeemUrl(c.token)} size={236} />
                </div>
              </div>
              <p className="text-center font-mono text-xl font-bold tracking-[2px]">{prettyCode(c.code)}</p>
              <p className="pb-3 text-center text-xs text-[#5C7276]">код — если камера не прочитает QR</p>
            </>
          ) : (
            <div className="flex flex-col items-center px-5 pb-5 text-center">
              <Kapi pose={c.status === 'redeemed' ? 'hooray' : 'empty'} height={150} />
              <p className="mt-2 font-display text-2xl font-bold text-[#00796B]">{c.status === 'redeemed' ? 'Купон погашен' : 'Купон сгорел'}</p>
              {c.status === 'redeemed' && c.redeemedAt && (
                <p className="mt-1 text-sm text-[#5C7276]">
                  {fmtDateTime(c.redeemedAt)}
                  {c.point ? ` · ${c.point}` : ''}. Приятного отдыха!
                </p>
              )}
            </div>
          )}
          <div className="coupon-live h-1.5" aria-hidden="true" />
          <div className="flex items-center gap-3 bg-[#E3F5F2] px-4 py-2.5">
            <span className="coupon-kapi shrink-0">
              <Kapi pose="happy" height={50} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{c.guest}</span>
              <span className="block text-xs font-semibold text-[#00796B]">Купон живой — не скриншот</span>
            </span>
            <span className="font-mono text-xl font-bold tabular-nums">{time}</span>
          </div>
        </div>

        <dl className="space-y-1.5 rounded-card bg-white/10 px-4 py-3 text-sm text-[#E6EFED]">
          <div className="flex justify-between gap-3">
            <dt className="text-[#9DB2B5]">Действует до</dt>
            <dd className="text-right font-semibold">{fmtDateTime(c.expiresAt)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[#9DB2B5]">Когда</dt>
            <dd className="text-right font-semibold">{scheduleLabel(c.days, c.hourFrom, c.hourTo)}</dd>
          </div>
          {c.terms && (
            <div className="flex justify-between gap-3">
              <dt className="shrink-0 text-[#9DB2B5]">Условия</dt>
              <dd className="text-right font-semibold">{c.terms}</dd>
            </div>
          )}
        </dl>
        <p className="mt-auto pt-2 text-center text-sm leading-snug text-[#CFE3E0]">
          Покажите экран официанту — он наведёт камеру своего телефона на QR и введёт ПИН заведения.
        </p>
      </div>
    </div>
  );
}
