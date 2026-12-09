import { BRAND } from '@/lib/brand';
import { asset } from '@/lib/routes';

/** Знак Uplace: солнце, горы, дом с меткой и волны. Исходник — design/logo (mark.py).
 *  night — в ночной теме показываем копию со светлым контуром (public/logo-mark.dark.svg) */
export function LogoMark({ size = 40, className = '', night = false }: { size?: number; className?: string; night?: boolean }) {
  const h = Math.round(size * 1.03);
  /* eslint-disable @next/next/no-img-element */
  if (!night) return <img src={asset('/logo-mark.svg')} width={size} height={h} alt="" aria-hidden="true" className={className} draggable={false} />;
  return (
    <>
      <img src={asset('/logo-mark.svg')} width={size} height={h} alt="" aria-hidden="true" className={`dark:hidden ${className}`} draggable={false} />
      <img src={asset('/logo-mark.dark.svg')} width={size} height={h} alt="" aria-hidden="true" className={`hidden dark:inline ${className}`} draggable={false} />
    </>
  );
  /* eslint-enable @next/next/no-img-element */
}

/** Название шрифтом логотипа */
export function Wordmark({ className = '' }: { className?: string }) {
  return <span className={`font-brand font-bold tracking-tight text-ink ${className}`}>{BRAND.name}</span>;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark size={compact ? 34 : 40} night />
      <span className="flex flex-col leading-none">
        <Wordmark className="text-[24px] leading-none" />
        {!compact && <span className="mt-1 hidden whitespace-nowrap text-[10.5px] font-semibold text-teal-text sm:block">{BRAND.tagline}</span>}
      </span>
    </span>
  );
}
