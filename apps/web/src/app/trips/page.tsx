'use client';

import Link from 'next/link';
import { useState } from 'react';
import { conversationIdForProperty, daysUntil, formatRange, formatPrice, getHost, getProperty, getUpcomingTrip, guestsLabel, plural } from '@solnce/api-client';
import type { BookingStatus } from '@solnce/types';
import { Icon, type IconName } from '@/components/Icon';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { useApp } from '@/lib/store';
import { routes } from '@/lib/routes';

const STATUS: Record<BookingStatus, { label: string; cls: string }> = {
  pending: { label: 'Ждёт подтверждения хозяина', cls: 'bg-sand-soft text-ink' },
  confirmed: { label: '✓ Бронь подтверждена', cls: 'bg-teal-soft text-teal-text' },
  cancelled: { label: 'Хозяин отменил запрос', cls: 'bg-coral-soft text-coral-text' },
  completed: { label: 'Поездка завершена', cls: 'bg-cream text-muted' },
};

export default function TripsPage() {
  const { bookings } = useApp();
  const trip = getUpcomingTrip();
  const p = getProperty(trip.propertyId)!;
  const host = getHost(p.hostId)!;
  const days = daysUntil(trip.checkIn);
  const [open, setOpen] = useState<null | 'route' | 'guide' | 'tips'>(null);

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 md:px-8">
      <h1 className="font-display text-3xl font-bold md:text-4xl">Мои поездки</h1>

      <div className="mt-6 max-w-[760px]">
        <section className="overflow-hidden rounded-card bg-white shadow-soft">
          <div className="relative">
            <PropertyPhoto src={p.images?.[0]} tone={p.photos[0]} variant={3} className="h-56" />
            <span className="absolute left-4 top-4 rounded-full bg-sand px-3 py-1.5 text-sm font-semibold">
              {days > 0 ? `До поездки ${plural(days, ['остался', 'осталось', 'осталось'])} ${days} ${plural(days, ['день', 'дня', 'дней'])}!` : 'Поездка уже началась'}
            </span>
          </div>
          <div className="p-5">
            <h2 className="font-display text-2xl font-bold">
              {p.title}, {p.city}
            </h2>
            <p className="mt-1 text-muted">
              {formatRange(trip.checkIn, trip.checkOut)} · {guestsLabel(trip.guests.adults, trip.guests.children)}
            </p>
            <p className="mt-1 text-sm text-muted">
              Заезд с {trip.checkInTime}, выезд до {trip.checkOutTime}
            </p>
            <div className="mt-5 grid gap-2">
              <QuickRow icon="navigation" title="Как добраться" note="Адрес, офлайн-карта, заказ трансфера" onClick={() => setOpen(open === 'route' ? null : 'route')} expanded={open === 'route'} />
              {open === 'route' && (
                <div className="rounded-btn bg-cream p-4 text-sm">
                  <p className="font-semibold">{trip.address}</p>
                  <p className="mt-1 text-muted">Из аэропорта Канкуна — 1 ч 40 мин на машине. Хозяйка может заказать трансфер за {formatPrice(6500)}.</p>
                </div>
              )}
              <QuickRow icon="wifi" title="Гид по дому и Wi-Fi" note="Пароль, правила дома, инструкция по выезду" onClick={() => setOpen(open === 'guide' ? null : 'guide')} expanded={open === 'guide'} />
              {open === 'guide' && <HouseGuide wifi={trip.wifiName} password={trip.wifiPassword} rules={trip.houseRules} />}
              <Link href={routes.chat(conversationIdForProperty(p.id))} className="flex min-h-14 items-center gap-3 rounded-btn border border-line px-4 py-2 hover:border-muted">
                <Icon name="phone" className="text-teal-text" />
                <span className="flex-1">
                  <span className="block font-semibold">Связаться с хозяином</span>
                  <span className="text-xs text-muted">
                    {host.name} · {host.responseTime}
                  </span>
                </span>
                <Icon name="chevron" size={18} />
              </Link>
              <QuickRow icon="sparkle" title="Рекомендации хозяина" note="Кафе, серф-споты, прокат рядом" onClick={() => setOpen(open === 'tips' ? null : 'tips')} expanded={open === 'tips'} />
              {open === 'tips' && (
                <ul className="space-y-2 rounded-btn bg-cream p-4 text-sm">
                  {trip.recommendations.map((r) => (
                    <li key={r.title}>
                      <span className="font-semibold">{r.title}</span> — <span className="text-muted">{r.note}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      {bookings.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-2xl font-bold">Мои запросы на бронь</h2>
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {bookings.map((b) => {
              const bp = getProperty(b.propertyId);
              if (!bp) return null;
              return (
                <li key={b.id} className="flex gap-4 rounded-card bg-white p-4 shadow-soft">
                  <PropertyPhoto src={bp.images?.[0]} tone={bp.photos[0]} variant={2} className="h-20 w-24 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-semibold">{bp.title}</p>
                    <p className="text-sm text-muted">
                      {formatRange(b.checkIn, b.checkOut)} · ≈ {formatPrice(b.total)}
                    </p>
                    <p className={`mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[b.status].cls}`}>{STATUS[b.status].label}</p>
                    {b.status === 'pending' && <p className="mt-1 text-xs text-muted">Договоритесь с хозяином в чате — он подтвердит бронь.</p>}
                    {b.status === 'confirmed' && <p className="mt-1 text-xs text-muted">Оплата — напрямую хозяину при заселении.</p>}
                    {b.status === 'cancelled' && (
                      <p className="mt-1 text-xs text-muted">
                        Не договорились — посмотрите{' '}
                        <Link href="/" className="font-semibold text-teal-text underline underline-offset-2">
                          другие варианты на эти даты
                        </Link>
                        .
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function QuickRow({ icon, title, note, onClick, expanded }: { icon: IconName; title: string; note: string; onClick: () => void; expanded: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={expanded} className="flex min-h-14 items-center gap-3 rounded-btn border border-line px-4 py-2 text-left hover:border-muted">
      <Icon name={icon} className="text-teal-text" />
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="text-xs text-muted">{note}</span>
      </span>
      <Icon name={expanded ? 'down' : 'chevron'} size={18} />
    </button>
  );
}

function HouseGuide({ wifi, password, rules }: { wifi: string; password: string; rules: string[] }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-btn bg-cream p-4 text-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-muted">Сеть: {wifi}</p>
          <p className="font-mono text-base font-semibold">{password}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(password).then(() => setCopied(true)).catch(() => {});
            setTimeout(() => setCopied(false), 2000);
          }}
          className="flex h-11 items-center gap-2 rounded-btn bg-white px-3 font-semibold shadow-sm"
        >
          <Icon name={copied ? 'check' : 'copy'} size={18} />
          {copied ? 'Скопировано' : 'Копировать'}
        </button>
      </div>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-muted">
        {rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </div>
  );
}
