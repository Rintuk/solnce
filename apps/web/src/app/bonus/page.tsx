'use client';

import Link from 'next/link';
import { Kapi } from '@/components/kapi/Kapi';
import { useAuth } from '@/lib/auth';
import { BONUS_KIND, BONUS_MONTH_CAP, BONUS_RULES, pointsWord, useBonus } from '@/lib/bonus';

const date = (s: string) => new Date(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

/** «Мои баллы»: баланс, что скоро сгорит, как заработать, история. Пока — только для тестеров. */
export default function BonusPage() {
  const { signedIn, loading } = useAuth();
  const { bonus } = useBonus();

  if (loading || !bonus) return <div className="mx-auto mt-8 h-40 max-w-[760px] animate-pulse rounded-card bg-white/60" aria-label="Загружаем баллы" />;

  if (!signedIn || !bonus.on) {
    return (
      <div className="mx-auto max-w-[760px] px-4 py-10 text-center md:px-8">
        <Kapi pose="happy" height={160} className="mx-auto" />
        <h1 className="mt-4 font-display text-2xl font-bold">Баллы скоро появятся</h1>
        <p className="mt-2 text-muted">Мы готовим бонусную программу. Когда запустим — расскажем.</p>
        <Link href="/profile" className="mt-5 inline-block font-semibold text-teal-text underline underline-offset-4">
          В профиль
        </Link>
      </div>
    );
  }

  const balance = bonus.balance ?? 0;
  const regular = bonus.month_regular ?? 0;
  const history = bonus.history ?? [];
  const expiring = bonus.expiring ?? [];
  const soon = expiring.reduce((s, x) => s + x.amount, 0);

  return (
    <div className="mx-auto max-w-[760px] px-4 py-6 md:px-8">
      {bonus.test && (
        <p className="mb-4 rounded-card bg-sand px-4 py-3 text-sm">
          <b>Тестовый режим.</b> Баллы видят только тестеры, они не настоящие и тратить их пока не на что — проверяем, как начисляются.
        </p>
      )}

      <section className="flex items-center gap-4 rounded-card bg-white p-5 shadow-soft">
        <Kapi pose="hooray" height={120} className="shrink-0" />
        <div className="min-w-0">
          <h1 className="text-sm font-semibold text-muted">Мои баллы</h1>
          <p className="font-display text-5xl font-bold leading-tight">
            {balance}
            <span className="ml-2 text-xl font-semibold text-muted">{pointsWord(balance)}</span>
          </p>
          {soon > 0 ? (
            <p className="mt-1 text-sm font-semibold text-coral-text">
              {soon} {pointsWord(soon)} сгорят {date(expiring[0].expires_at)}
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">Баллы действуют 6 месяцев с начисления</p>
          )}
        </div>
      </section>

      <section aria-labelledby="earn" className="mt-6 rounded-card bg-white p-5 shadow-soft">
        <h2 id="earn" className="font-semibold">Как заработать</h2>
        <ul className="mt-3 divide-y divide-line">
          {BONUS_RULES.map((r) => (
            <li key={r.what} className="flex items-start justify-between gap-3 py-2.5">
              <span className="text-sm">
                {r.what}
                {r.host && <span className="ml-1.5 rounded-full bg-sand px-2 py-0.5 text-[11px] font-semibold">хозяевам</span>}
                <span className="block text-xs text-muted">{r.how}</span>
              </span>
              <span className="shrink-0 font-display text-lg font-bold text-teal-text">+{r.points}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3">
          <div className="flex justify-between text-xs text-muted">
            <span>Отзывы, поездки и друзья в этом месяце</span>
            <span>
              {regular} из {BONUS_MONTH_CAP}
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#EFE9DF]" role="progressbar" aria-valuemin={0} aria-valuemax={BONUS_MONTH_CAP} aria-valuenow={regular} aria-label="Баллы за месяц">
            <div className="h-full rounded-full bg-teal" style={{ width: `${Math.min(100, (regular / BONUS_MONTH_CAP) * 100)}%` }} />
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">Скоро баллами можно будет оплатить продвижение объявления, VIP-радар и лишние радары. Проживание баллами не оплачивается, деньгами они не выводятся.</p>
      </section>

      <section aria-labelledby="hist" className="mt-6 rounded-card bg-white p-5 shadow-soft">
        <h2 id="hist" className="font-semibold">История</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Пока пусто. Заполни профиль — это первые 30 баллов.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {history.map((h) => (
              <li key={h.id} className="flex items-start justify-between gap-3 py-2.5">
                <span className="min-w-0 text-sm">
                  <span className="font-semibold">{BONUS_KIND[h.kind]}</span>
                  {h.note && <span className="text-muted"> · {h.note}</span>}
                  <span className="block text-xs text-muted">
                    {date(h.created_at)}
                    {h.amount > 0 && h.expires_at && (h.remaining ?? 0) > 0 ? ` · сгорит ${date(h.expires_at)}` : ''}
                    {h.amount > 0 && h.remaining === 0 ? (h.expires_at && new Date(h.expires_at) <= new Date() ? ' · сгорело' : ' · использовано') : ''}
                  </span>
                </span>
                <span className={`shrink-0 font-display text-lg font-bold ${h.amount > 0 ? 'text-teal-text' : 'text-coral-text'}`}>
                  {h.amount > 0 ? `+${h.amount}` : `−${-h.amount}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
