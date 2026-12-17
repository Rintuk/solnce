'use client';

import { useEffect, useRef, useState } from 'react';
import type { Currency } from '@solnce/types';
import { CURRENCY_INFO, formatPrice, type RateCode } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { useApp } from '@/lib/store';
import { useFx } from '@/lib/fx';

const CHOICES: Currency[] = ['KGS', 'USD', 'KZT', 'RUB'];

/** Цвет кружка с символом валюты */
const BADGE: Record<Currency | 'EUR' | 'CNY', string> = {
  KGS: 'bg-[#E4002B] text-[#FFD200]',
  USD: 'bg-[#2E7D4F] text-[#fff]',
  KZT: 'bg-[#00AFCA] text-[#FEC50C]',
  RUB: 'bg-[#1C3F94] text-[#fff]',
  EUR: 'bg-[#003399] text-[#FFCC00]',
  CNY: 'bg-[#DE2910] text-[#FFDE00]',
};

const TABLE: { code: RateCode; name: string; symbol: string; per: number }[] = [
  { code: 'USD', name: 'Доллар', symbol: '$', per: 1 },
  { code: 'EUR', name: 'Евро', symbol: '€', per: 1 },
  { code: 'RUB', name: 'Рубль', symbol: '₽', per: 100 },
  { code: 'KZT', name: 'Тенге', symbol: '₸', per: 100 },
  { code: 'CNY', name: 'Юань', symbol: '¥', per: 1 },
];

/** Пример цены на карточках выбора — обычная ночь у озера */
const SAMPLE_NIGHT = 5000;

const num = (v: number, digits = 2) => v.toLocaleString('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: digits });

// Смена валюты перерисовывает всё приложение — окно помнит, что открыто, и не играет анимацию второй раз
let openNow = false;

export function useCurrencySheet() {
  const [open, setOpen] = useState(openNow);
  const set = (v: boolean) => {
    openNow = v;
    setOpen(v);
  };
  return { open, show: () => set(true), hide: () => set(false) };
}

export function CurrencySheet({ onClose }: { onClose: () => void }) {
  const { currency, setCurrency } = useApp();
  const fx = useFx();
  const panel = useRef<HTMLDivElement>(null);
  const [animate] = useState(() => !panelShown);

  useEffect(() => {
    panelShown = true;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    panel.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => {
    panelShown = false;
    onClose();
  };

  return (
    <div className={`fixed inset-0 z-50 flex items-end justify-center bg-ink/45 backdrop-blur-[2px] sm:items-center ${animate ? 'animate-[fade-in_.2s_ease-out]' : ''}`} onClick={close}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cur-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] bg-cream px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl outline-none sm:max-w-lg sm:rounded-[28px] sm:p-6 ${animate ? 'animate-[sheet-up_.32s_cubic-bezier(.2,.9,.3,1.1)]' : ''}`}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" aria-hidden />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="cur-title" className="font-display text-2xl font-bold">
              Валюта цен
            </h2>
            <p className="mt-1 text-sm leading-snug text-muted">Хозяева указывают цены в сомах — мы пересчитаем по курсу Нацбанка.</p>
          </div>
          <button type="button" onClick={close} aria-label="Закрыть" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-soft hover:bg-sand-soft">
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Валюта">
          {CHOICES.map((c) => {
            const on = currency === c;
            const info = CURRENCY_INFO[c];
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setCurrency(c)}
                className={`relative flex flex-col items-start gap-2.5 rounded-[20px] bg-white p-3.5 text-left shadow-soft transition hover:-translate-y-0.5 ${on ? 'ring-2 ring-teal' : 'ring-1 ring-line'}`}
              >
                <span className={`flex h-11 w-11 items-center justify-center rounded-full font-display text-xl font-bold shadow-inner ${BADGE[c]}`} aria-hidden>
                  {info.symbol}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold leading-tight">{info.name}</span>
                  <span className="mt-1 block text-xs text-muted">
                    сутки ≈ <b className="font-semibold text-ink">{formatPrice(SAMPLE_NIGHT, c)}</b>
                  </span>
                </span>
                {on && (
                  <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-teal text-[#fff]" aria-hidden>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <section aria-labelledby="rates-title" className="mt-6 overflow-hidden rounded-[22px] bg-white shadow-soft">
          <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
            <h3 id="rates-title" className="font-semibold">
              Курсы Нацбанка КР
            </h3>
            <span className="text-xs text-muted">{fx.date ? `на ${fx.date}` : 'последние известные'}</span>
          </div>
          <table className="w-full text-sm">
            <thead className="sr-only">
              <tr>
                <th>Валюта</th>
                <th>Сколько стоит в сомах</th>
                <th>Изменение</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {TABLE.map((r) => {
                const rate = fx.rates[r.code];
                const old = fx.prev?.[r.code];
                const diff = old ? rate - old : 0;
                const sel = (currency as string) === r.code;
                return (
                  <tr key={r.code} className={sel ? 'bg-teal-soft/60' : ''}>
                    <td className="py-2.5 pl-4 pr-2">
                      <span className="flex items-center gap-2.5">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${BADGE[r.code]}`} aria-hidden>
                          {r.symbol}
                        </span>
                        <span className="min-w-0 leading-tight">
                          <span className="block font-medium">{r.name}</span>
                          <span className="text-xs text-muted">{r.code}</span>
                        </span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2.5 text-right tabular-nums">
                      <span className="text-muted">
                        {r.per} {r.symbol} =
                      </span>{' '}
                      <b className="font-semibold">{num(rate * r.per)}</b> <span className="text-muted">с</span>
                    </td>
                    <td className="w-10 py-2.5 pr-4 text-right text-xs font-semibold tabular-nums">
                      {diff > 0 ? (
                        <span className="text-coral-text" title={`Вырос с ${fx.prevDate}`}>
                          ▲
                        </span>
                      ) : diff < 0 ? (
                        <span className="text-teal-text" title={`Упал с ${fx.prevDate}`}>
                          ▼
                        </span>
                      ) : (
                        <span className="text-line">•</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <p className="mt-4 flex gap-2 px-1 text-xs leading-snug text-muted">
          <span aria-hidden>💡</span>
          Цены в других валютах — примерные. Платите хозяину так, как договоритесь в чате.
        </p>
      </div>
    </div>
  );
}

let panelShown = false;
