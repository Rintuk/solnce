import { BRAND } from '@/lib/brand';

export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.75} viewBox="8 8 64 54" aria-hidden="true">
      <g stroke="#0A2F35" strokeWidth="2.5" strokeLinecap="round">
        <line x1="40" y1="12" x2="40" y2="20" />
        <line x1="22" y1="18" x2="27" y2="24" />
        <line x1="58" y1="18" x2="53" y2="24" />
        <line x1="14" y1="32" x2="22" y2="34" />
        <line x1="66" y1="32" x2="58" y2="34" />
      </g>
      <path d="M24 44 A16 16 0 0 1 56 44" fill="#FF6B4A" stroke="#0A2F35" strokeWidth="2.5" />
      <path d="M12 50 Q26 44 40 50 T68 50" fill="none" stroke="#00A896" strokeWidth="3" strokeLinecap="round" />
      <path d="M18 58 Q30 53 42 58 T62 58" fill="none" stroke="#0A2F35" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark size={compact ? 34 : 40} />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[19px] font-bold tracking-tight text-ink">{BRAND.name}</span>
        {!compact && <span className="mt-1 text-[9px] font-bold tracking-[0.2em] text-teal-text">{BRAND.tagline}</span>}
      </span>
    </span>
  );
}
