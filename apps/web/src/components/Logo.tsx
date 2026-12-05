import { BRAND } from '@/lib/brand';
import { asset } from '@/lib/routes';

/** Знак Uplace: солнце, горы, дом с меткой и волны. Исходник — design/logo (mark.py) */
export function LogoMark({ size = 40, className = '' }: { size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={asset('/logo-mark.svg')} width={size} height={Math.round(size * 1.03)} alt="" aria-hidden="true" className={className} draggable={false} />;
}

/** Название шрифтом логотипа */
export function Wordmark({ className = '' }: { className?: string }) {
  return <span className={`font-brand font-bold tracking-tight text-ink ${className}`}>{BRAND.name}</span>;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark size={compact ? 34 : 40} />
      <span className="flex flex-col leading-none">
        <Wordmark className="text-[24px] leading-none" />
        {!compact && <span className="mt-1 hidden whitespace-nowrap text-[10.5px] font-semibold text-teal-text sm:block">{BRAND.tagline}</span>}
      </span>
    </span>
  );
}
