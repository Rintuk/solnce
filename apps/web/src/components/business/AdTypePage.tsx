'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/Icon';
import { Kapi, type KapiPose } from '@/components/kapi/Kapi';
import type { AdLeadKind } from '@/lib/adLeads';

/**
 * Шаблон страницы «как работает» для вида рекламы на /business/…:
 * обложка → 4 шага с Капи → (своя секция) → преимущества → цена → вопросы → заявка.
 */
export interface AdTypeContent {
  kind: AdLeadKind;
  eyebrow: string;
  title: string;
  lead: string;
  hero: ReactNode;
  stepsTitle?: string;
  stepsLead: string;
  steps: { pose: KapiPose; who: string; title: string; text: string }[];
  extra?: ReactNode;
  benefitsTitle: string;
  benefits: { icon: IconName; title: string; text: string }[];
  priceTitle: string;
  priceText: string;
  priceList: string[];
  faq: { q: string; a: string }[];
  finalTitle: string;
  finalText: string;
}

export function AdTypePage(c: AdTypeContent) {
  const lead = `/business?kind=${c.kind}#zayavka`;
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 md:px-8 md:py-10">
      <Link href="/business" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <Icon name="back" size={16} /> Реклама на Uplace
      </Link>

      <section className="mt-3 grid items-center gap-8 overflow-hidden rounded-card bg-[linear-gradient(135deg,#F4E6CC_0%,#F8EEDC_55%,#FCF6EA_100%)] dark:bg-[linear-gradient(135deg,#0A2F35_0%,#134850_55%,#1F6268_100%)] px-6 py-8 text-[#0A2F35] shadow-soft dark:text-[#fff] md:grid-cols-[1.15fr_1fr] md:px-12 md:py-12">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-coral-text dark:text-[rgb(255_255_255/0.8)]">{c.eyebrow}</p>
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight md:text-[44px]">{c.title}</h1>
          <p className="mt-3 max-w-xl text-base text-[#0A2F35]/80 dark:text-[rgb(255_255_255/0.9)] md:text-lg">{c.lead}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={lead} className="btn-3d flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white hover:bg-coral-dark">
              Оставить заявку
            </Link>
            <a href="#kak" className="flex h-12 items-center rounded-btn bg-[#0A2F35]/[0.08] px-6 font-semibold text-[#0A2F35] transition hover:bg-[#0A2F35]/[0.14] dark:bg-[rgb(255_255_255/0.15)] dark:text-[#fff] dark:hover:bg-[rgb(255_255_255/0.25)]">
              Как это работает
            </a>
          </div>
        </div>
        <div className="stay-light flex justify-center md:justify-end">{c.hero}</div>
      </section>

      <section id="kak" className="mt-12 scroll-mt-24">
        <h2 className="font-display text-2xl font-bold md:text-3xl">{c.stepsTitle ?? 'Как это работает'}</h2>
        <p className="mt-2 max-w-2xl text-muted">{c.stepsLead}</p>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.steps.map((s, i) => (
            <li key={s.title} className="relative flex flex-col rounded-card bg-white p-5 shadow-soft">
              <span className="absolute left-5 top-5 flex h-8 w-8 items-center justify-center rounded-full bg-coral font-bold text-white">{i + 1}</span>
              <div className="flex h-32 items-end justify-center">
                <Kapi pose={s.pose} height={118} />
              </div>
              <p className="mt-3 text-xs font-semibold uppercase tracking-[0.12em] text-teal-text">{s.who}</p>
              <p className="mt-1 font-display text-xl font-semibold leading-snug">{s.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {c.extra}

      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold md:text-3xl">{c.benefitsTitle}</h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {c.benefits.map((b) => (
            <li key={b.title} className="flex gap-4 rounded-card bg-white p-5 shadow-soft">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal-text">
                <Icon name={b.icon} size={22} />
              </span>
              <span>
                <span className="block font-semibold">{b.title}</span>
                <span className="mt-1 block text-sm text-muted">{b.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12 flex flex-col gap-5 rounded-card bg-sand-soft p-6 md:flex-row md:items-center md:p-8">
        <div className="flex-1">
          <h2 className="font-display text-2xl font-bold">{c.priceTitle}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed">{c.priceText}</p>
          <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            {c.priceList.map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Icon name="check" size={16} className="shrink-0 text-teal-text" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <Link href={lead} className="btn-3d flex h-12 shrink-0 items-center justify-center rounded-btn bg-coral px-8 font-semibold text-white hover:bg-coral-dark">
          Узнать цену
        </Link>
      </section>

      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold md:text-3xl">Частые вопросы</h2>
        <div className="mt-4 divide-y divide-line rounded-card bg-white shadow-soft">
          {c.faq.map((f) => (
            <details key={f.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                {f.q}
                <Icon name="down" size={18} className="shrink-0 text-muted transition group-open:rotate-180" />
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-12 flex flex-col items-center gap-5 rounded-card bg-teal-soft px-6 py-8 text-center md:flex-row md:px-10 md:text-left">
        <Kapi pose="deal" height={130} className="shrink-0" />
        <div className="flex-1">
          <p className="font-display text-2xl font-bold">{c.finalTitle}</p>
          <p className="mt-1 text-muted">{c.finalText}</p>
        </div>
        <Link href={lead} className="btn-3d flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white hover:bg-coral-dark">
          Оставить заявку
        </Link>
      </section>

      <OtherTypes current={c.kind} />
    </div>
  );
}

const TYPES: { kind: AdLeadKind; href: string; icon: IconName; title: string }[] = [
  { kind: 'banner', href: '/business/banner', icon: 'megaphone', title: 'Баннер на главной' },
  { kind: 'hot', href: '/business/sponsor', icon: 'sparkle', title: 'Спонсор подборки' },
  { kind: 'coupon', href: '/business/coupons', icon: 'gift', title: 'Купоны для гостей' },
  { kind: 'resort', href: '/business/resorts', icon: 'home', title: 'Пансионатам и отелям' },
];

/** Внизу — остальные виды рекламы */
export function OtherTypes({ current }: { current: AdLeadKind }) {
  return (
    <nav aria-label="Другие виды рекламы" className="mt-10">
      <p className="text-sm font-semibold text-muted">Другие возможности</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {TYPES.filter((t) => t.kind !== current).map((t) => (
          <Link key={t.kind} href={t.href} className="flex items-center gap-3 rounded-card bg-white p-4 shadow-soft transition hover:-translate-y-0.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal-text">
              <Icon name={t.icon} size={20} />
            </span>
            <span className="flex-1 font-semibold">{t.title}</span>
            <Icon name="chevron" size={16} className="text-muted" />
          </Link>
        ))}
      </div>
    </nav>
  );
}
