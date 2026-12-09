'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatPrice, formatRange, plural } from '@solnce/api-client';
import { HostShell } from '@/components/host/HostShell';
import { DemandNotifyToggle } from '@/components/host/DemandNotifyToggle';
import { Icon } from '@/components/Icon';
import { Kapi } from '@/components/kapi/Kapi';
import { routes } from '@/lib/routes';
import { OFFER_DURATIONS, timeLeft, useDemand, type DemandRow } from '@/lib/offers';
import { AfterPause } from '@/components/AfterPause';

/**
 * «Спрос рядом»: гости в вашем посёлке или пансионате включили радар, но ваш объект им немного не подходит —
 * цена выше бюджета (не больше чем на 30%) или нужные даты заняты. Можно предложить цену только этому гостю.
 */
export default function HostDemandPage() {
  const { items, ready, makeOffer, withdraw } = useDemand();
  return (
    <HostShell title="Спрос рядом" subtitle="Гости ищут жильё рядом с вами — ваш объект им почти подходит">
      <p className="mt-3 max-w-2xl text-sm text-ink/80">
        Имени и контактов гостя не видно. Предложите цену — гостю придёт уведомление, и он сможет забронировать по ней. Цена действует только для этого
        гостя и столько, сколько вы выберете (от часа до двух недель). Отозвать можно в любой момент.
      </p>
      <div className="mt-4">
        <DemandNotifyToggle />
      </div>
      {!ready ? (
        <div className="mt-6 h-32 animate-pulse rounded-card bg-white/60" aria-label="Загружаем" />
      ) : items.length === 0 ? (
        <AfterPause ms={700}>
          <div className="mt-6 flex flex-col items-center rounded-card bg-white p-8 text-center shadow-soft">
            <Kapi pose="search" height={130} className="h-[130px] w-auto" />
            <p className="mt-4 font-display text-2xl font-bold">Пока никого</p>
            <p className="mt-2 max-w-md text-muted">
              Когда гость включит радар в вашем посёлке, а ваша цена окажется чуть выше его бюджета или даты заняты, запрос появится здесь.
            </p>
          </div>
        </AfterPause>
      ) : (
        <ul className="mt-5 space-y-3">
          {items.map((r) => (
            <DemandCard key={`${r.radar_id}-${r.listing_id}`} row={r} onOffer={makeOffer} onWithdraw={withdraw} />
          ))}
        </ul>
      )}
    </HostShell>
  );
}

function DemandCard({
  row,
  onOffer,
  onWithdraw,
}: {
  row: DemandRow;
  onOffer: (row: DemandRow, price: number, message: string, hours: number) => Promise<{ error?: string }>;
  onWithdraw: (row: DemandRow) => Promise<{ error?: string }>;
}) {
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(() => String(row.budget ?? Math.round(row.listing_price * 0.9)));
  const [message, setMessage] = useState('');
  const [hours, setHours] = useState(24);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const n = Number(price);
  const valid = Number.isFinite(n) && n >= 500 && n < row.listing_price;
  const priceIssue = row.reason === 'price' || row.reason === 'both';
  const datesIssue = row.reason === 'dates' || row.reason === 'both';

  const send = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    const r = await onOffer(row, n, message.trim(), hours);
    setBusy(false);
    if (r.error) setError(r.error);
    else setOpen(false);
  };

  return (
    <li className="rounded-card bg-white p-4 shadow-soft">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal-text">
          <Icon name="radar" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            Ищут{row.check_in && row.check_out ? ` ${formatRange(row.check_in, row.check_out)}` : ' жильё'}
            {row.guests ? ` · ${row.guests} ${plural(row.guests, ['гость', 'гостя', 'гостей'])}` : ''}
          </p>
          <p className="mt-0.5 text-sm text-muted">
            Для объекта «{row.listing_title}»
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {priceIssue && row.budget != null && (
              <li>
                Бюджет гостя <b>{formatPrice(row.budget)}</b> в сутки — у вас {formatPrice(row.listing_price)}
              </li>
            )}
            {datesIssue && <li>У вас заняты нужные даты — если освободятся, откройте их в календаре, и гостю сразу придёт уведомление</li>}
          </ul>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {row.offer_status === 'sent' ? (
          <>
            <p className="mr-auto text-sm">
              <span className="font-semibold text-teal-text">✓ Предложено {formatPrice(row.offer_price ?? 0)} в сутки</span>
              {row.offer_expires_at && <span className="text-muted"> · {timeLeft(row.offer_expires_at)}</span>}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                const r = await onWithdraw(row);
                setBusy(false);
                if (r.error) setError(r.error);
              }}
              className="h-10 rounded-full border border-line px-4 text-sm font-semibold text-coral-text hover:border-coral disabled:opacity-50"
            >
              Отозвать
            </button>
            {error && <p className="w-full text-sm font-medium text-coral-text">{error}</p>}
          </>
        ) : row.offer_status === 'accepted' || row.offer_status === 'declined' ? (
          <p className="text-sm font-semibold text-teal-text">{row.offer_status === 'accepted' ? '✓ Гость забронировал по вашей цене' : 'Гость отказался от предложения'}</p>
        ) : open ? (
          <div className="w-full space-y-3">
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">Цена для этого гостя</span>
              <span className="relative">
                <input
                  inputMode="numeric"
                  value={price}
                  onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 7))}
                  className="h-11 w-36 rounded-full border border-line bg-white pl-4 pr-20 text-base outline-none focus:border-teal"
                  aria-label="Цена в сутки, сом"
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted">сом/сут</span>
              </span>
              {!valid && <span className="text-xs text-coral-text">от 500 и ниже {formatPrice(row.listing_price)}</span>}
            </label>
            <div>
              <p className="text-sm font-semibold">Сколько действует предложение</p>
              <div role="group" aria-label="Срок предложения" className="mt-2 flex flex-wrap gap-2">
                {OFFER_DURATIONS.map((d) => (
                  <button
                    key={d.hours}
                    type="button"
                    aria-pressed={hours === d.hours}
                    onClick={() => setHours(d.hours)}
                    className={`h-9 rounded-full border px-3 text-sm font-semibold transition ${hours === d.hours ? 'border-teal bg-teal-soft' : 'border-line bg-white hover:border-muted'}`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 300))}
              rows={2}
              placeholder="Пара слов гостю (необязательно): «Есть мангал и парковка, ждём!»"
              className="w-full rounded-btn border border-line bg-white px-4 py-2.5 text-base outline-none focus:border-teal"
            />
            {error && <p className="text-sm font-medium text-coral-text">{error}</p>}
            <div className="flex gap-2">
              <button type="button" disabled={!valid || busy} onClick={() => void send()} className="btn-3d h-11 flex-1 rounded-btn bg-coral font-semibold text-white disabled:opacity-50">
                {busy ? 'Отправляем…' : 'Отправить предложение'}
              </button>
              <button type="button" onClick={() => setOpen(false)} className="btn-3d-light h-11 rounded-btn border border-line px-4 font-semibold">
                Отмена
              </button>
            </div>
          </div>
        ) : (
          <>
            {(row.offer_status === 'withdrawn' || row.offer_status === 'expired') && (
              <span className="mr-1 text-sm text-muted">{row.offer_status === 'withdrawn' ? 'Предложение отозвано' : 'Срок предложения истёк'} ·</span>
            )}
            <button type="button" onClick={() => setOpen(true)} className="btn-3d-teal flex h-10 items-center rounded-full bg-teal px-4 text-sm font-semibold text-white">
              {row.offer_status ? 'Предложить снова' : 'Предложить цену'}
            </button>
            {datesIssue && (
              <Link href={routes.edit(row.listing_id, 'calendar')} className="flex h-10 items-center rounded-full border border-line px-4 text-sm font-semibold hover:border-ink">
                Открыть даты
              </Link>
            )}
          </>
        )}
      </div>
    </li>
  );
}
