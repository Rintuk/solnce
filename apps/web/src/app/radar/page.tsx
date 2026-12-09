'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { filterProperties, formatPrice, getProperty, getProperties, plural } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { Kapi } from '@/components/kapi/Kapi';
import { PushCard } from '@/components/PushCard';
import { BudgetInput, parseBudget } from '@/components/BudgetInput';
import { useAuth } from '@/lib/auth';
import { radarDetails, radarExpired, useRadars, type Radar } from '@/lib/radars';
import { offerOpen, useMyOffers } from '@/lib/offers';
import { routes } from '@/lib/routes';
import { AfterPause } from '@/components/AfterPause';

/** Ссылка на поиск с условиями радара */
function searchHref(r: Radar): string {
  return `/?radar=${encodeURIComponent(JSON.stringify(r.filters))}#rezultaty`;
}

export default function RadarPage() {
  const router = useRouter();
  const { signedIn, loading } = useAuth();
  const { items, ready, setActive, setBudget, setShare, remove } = useRadars();
  const { items: offers } = useMyOffers();
  useEffect(() => {
    if (!loading && !signedIn) router.replace('/login?next=/radar');
  }, [loading, signedIn, router]);

  if (loading || !ready) return <div className="mx-auto mt-10 h-40 max-w-[760px] animate-pulse rounded-card bg-white/60" aria-label="Загружаем" />;
  if (!signedIn) return null;
  const all = getProperties();

  return (
    <div className="mx-auto max-w-[760px] px-4 py-6 md:px-8">
      <h1 className="flex items-center gap-2 font-display text-3xl font-bold md:text-4xl">
        <Icon name="radar" size={30} className="text-teal-text" />
        Радар
      </h1>
      <p className="mt-2 text-ink/80">
        Сохрани поиск — и я пришлю уведомление, когда появится новое жильё, освободятся нужные даты или снизится цена.
      </p>

      <div className="mt-5">
        <PushCard compact />
      </div>

      {items.length === 0 ? (
        <AfterPause ms={700}>
          <div className="mt-6 flex flex-col items-center rounded-card bg-white p-8 text-center shadow-soft">
            <Kapi pose="search" height={140} className="h-[140px] w-auto" />
            <p className="mt-4 font-display text-2xl font-bold">Радар пока не включён</p>
            <p className="mt-2 max-w-sm text-muted">Задай в поиске место, даты и гостей и нажми «Включить радар» под результатами.</p>
            <Link href="/#poisk" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
              К поиску
            </Link>
          </div>
        </AfterPause>
      ) : (
        <ul className="mt-5 space-y-3">
          {items.map((r) => {
            const expired = radarExpired(r);
            const found = filterProperties(all, r.filters).length;
            const details = radarDetails(r.filters);
            return (
              <li key={r.id} className={`rounded-card bg-white p-4 shadow-soft ${!r.active || expired ? 'opacity-70' : ''}`}>
                <div className="flex items-start gap-3">
                  <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${r.active && !expired ? 'bg-teal-soft text-teal-text' : 'bg-sand text-muted'}`}>
                    <Icon name="radar" size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{r.title}</p>
                    {details.length > 0 && <p className="mt-0.5 text-sm text-muted">{details.join(' · ')}</p>}
                    <p className="mt-1 text-xs font-semibold text-teal-text">
                      {expired ? 'Даты прошли — радар не сработает' : !r.active ? 'На паузе' : `Следит · сейчас подходит ${found} ${plural(found, ['вариант', 'варианта', 'вариантов'])}`}
                    </p>
                  </div>
                  <label className="relative inline-flex shrink-0 cursor-pointer items-center" title={r.active ? 'Поставить на паузу' : 'Включить'}>
                    <input type="checkbox" className="peer sr-only" checked={r.active} disabled={expired} onChange={(e) => void setActive(r.id, e.target.checked)} aria-label={`Радар «${r.title}» включён`} />
                    <span className="h-7 w-12 rounded-full bg-line transition peer-checked:bg-teal peer-disabled:opacity-50" />
                    <span className="absolute left-1 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
                  </label>
                </div>
                <BudgetRow radar={r} onSave={(b) => void setBudget(r.id, b)} />
                <label className="mt-3 flex cursor-pointer items-start gap-3 border-t border-line pt-3 text-sm">
                  <input type="checkbox" checked={r.share_with_hosts !== false} onChange={(e) => void setShare(r.id, e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-teal" />
                  <span>
                    <span className="font-semibold">Показывать запрос хозяевам рядом</span>
                    <span className="block text-muted">Хозяева в этом посёлке увидят даты, гостей и бюджет (без имени и контактов) и смогут предложить цену только тебе</span>
                  </span>
                </label>
                {offers
                  .filter((o) => o.radar_id === r.id && o.status === 'sent' && offerOpen(o))
                  .map((o) => {
                    const prop = getProperty(o.listing_id);
                    return (
                      <Link
                        key={o.id}
                        href={`${routes.property(o.listing_id)}&offer=${o.id}`}
                        className="mt-3 flex items-center gap-3 rounded-btn bg-coral-soft px-3 py-2.5 text-sm hover:brightness-[0.98]"
                      >
                        <Icon name="gift" size={18} className="shrink-0 text-coral-text" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">Предложение: {formatPrice(o.price)} в сутки</span>
                          <span className="block truncate text-ink/80">{prop?.title ?? 'Объявление хозяина'}</span>
                        </span>
                        <Icon name="chevron" size={16} />
                      </Link>
                    );
                  })}
                <div className="mt-3 flex gap-2 border-t border-line pt-3">
                  <Link href={searchHref(r)} className="flex h-10 items-center rounded-full border border-line px-4 text-sm font-semibold hover:border-ink">
                    Смотреть варианты
                  </Link>
                  <button type="button" onClick={() => void remove(r.id)} className="ml-auto h-10 rounded-full px-3 text-sm font-semibold text-coral-text hover:bg-coral-soft">
                    Удалить
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Желаемый бюджет в сутки: показать и изменить */
function BudgetRow({ radar, onSave }: { radar: Radar; onSave: (budget: number | null) => void }) {
  const saved = radar.filters.priceMax != null ? String(radar.filters.priceMax) : '';
  const [value, setValue] = useState(saved);
  const changed = value !== saved;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
      <BudgetInput value={value} onChange={setValue} id={`budget-${radar.id}`} />
      {changed && (
        <button type="button" onClick={() => onSave(parseBudget(value))} className="btn-3d-teal h-10 rounded-full bg-teal px-4 text-sm font-semibold text-white">
          Сохранить
        </button>
      )}
    </div>
  );
}
