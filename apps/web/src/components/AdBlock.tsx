'use client';

import { adIsLive, safeAdHref, type AdSlot } from '@/lib/ads';
import { Kapi } from '@/components/kapi/Kapi';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { track } from '@/lib/track';

const LABEL = 'absolute right-3 top-3 z-10 rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted backdrop-blur';

/** Рекламный блок: объявление рекламодателя или заглушка, пока слот свободен */
export function AdBlock({ ad, large = false, preview = false }: { ad: AdSlot; large?: boolean; preview?: boolean }) {
  const h = large ? 'min-h-32 md:min-h-48' : 'min-h-32 md:min-h-40';
  // в предпросмотре админки показываем рекламу, даже если она на паузе или ещё без ссылки
  if (preview ? !!ad.title?.trim() : adIsLive(ad)) {
    const body = (
      <>
        <PropertyPhoto src={ad.image} tone="lagoon" variant={2} className="absolute inset-0 transition duration-300 group-hover:scale-105" label={ad.title} />
        <span className="absolute inset-0 bg-gradient-to-t from-ink/60 via-ink/10 to-transparent" />
        <span className={LABEL}>Реклама</span>
        <span className="absolute bottom-0 left-0 p-4 text-white md:p-5">
          <span className="block font-display text-xl font-bold md:text-2xl">{ad.title}</span>
          {ad.note && <span className="mt-1 block text-sm text-white/90">{ad.note}</span>}
        </span>
      </>
    );
    const cls = `group relative block overflow-hidden rounded-card text-left shadow-soft ${h}`;
    const href = ad.href ? safeAdHref(ad.href) : null;
    return preview || !href ? (
      <div className={cls}>{body}</div>
    ) : (
      <a href={href} target="_blank" rel="sponsored noopener noreferrer" className={cls} onClick={() => track('ad_click', { props: { ad: ad.id, title: ad.title } })}>
        {body}
      </a>
    );
  }
  return (
    <div className={`relative flex items-center gap-3 overflow-hidden rounded-card border-2 border-dashed border-line bg-white/70 p-4 pt-8 md:gap-4 md:p-5 ${h}`}>
      <span className={LABEL}>Реклама</span>
      <Kapi pose="happy" height={96} className="h-16 w-auto shrink-0 md:h-24" />
      <span>
        <span className="block font-display text-lg font-bold md:text-xl">Место для рекламы</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-muted md:mt-1 md:text-sm">Пансионат, кафе, прокат или экскурсии — здесь вас увидят гости.</span>
      </span>
    </div>
  );
}
