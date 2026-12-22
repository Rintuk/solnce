'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { Icon } from './Icon';

/**
 * «Станьте одним из первых хозяев» — приглашение разместить жильё, пока сервис только открылся.
 * Хозяевам и администраторам не показываем (у них свой кабинет); пока вход не определился — тоже не показываем, без мелькания.
 * compact — строка в «Ничего не нашлось».
 */
export function BeFirstHost({ compact = false }: { compact?: boolean }) {
  const { loading, profile, roleHint } = useAuth();
  const role = profile?.role ?? roleHint;
  if (loading || role === 'host' || role === 'admin') return null;

  if (compact)
    return (
      <p className="mt-5 text-sm text-muted">
        Сдаёте жильё в этих местах?{' '}
        <Link href="/host/objects" className="font-semibold text-teal-text underline underline-offset-2">
          Станьте одним из первых хозяев
        </Link>
      </p>
    );

  return (
    <div className="mb-4 flex flex-col gap-3 rounded-card bg-ink px-5 py-4 text-white shadow-soft sm:flex-row sm:items-center sm:justify-between md:mb-5 md:px-6">
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/70">Uplace только открылся</p>
        <p className="mt-1 font-display text-lg font-bold leading-snug md:text-xl">Сдаёте жильё? Станьте одним из первых хозяев</p>
        <p className="mt-0.5 text-sm text-white/80">Бесплатно и без комиссии — гость платит вам напрямую.</p>
      </div>
      <Link
        href="/host/objects"
        className="btn-3d flex h-11 shrink-0 items-center justify-center gap-2 rounded-btn bg-coral px-5 font-semibold text-white hover:bg-coral-dark"
      >
        <Icon name="plus" size={18} /> Разместить жильё
      </Link>
    </div>
  );
}
