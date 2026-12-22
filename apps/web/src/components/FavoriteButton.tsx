'use client';

import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/store';
import { useAuth } from '@/lib/auth';
import { Icon } from './Icon';
import { stripBase } from '@/lib/routes';
import { track } from '@/lib/track';

export function FavoriteButton({ id, className = '', glass = false }: { id: string; className?: string; glass?: boolean }) {
  const { isFavorite, toggleFavorite } = useApp();
  const { signedIn } = useAuth();
  const router = useRouter();
  const on = isFavorite(id);
  const look = glass
    ? `border border-white/40 bg-[rgba(10,47,53,0.3)] backdrop-blur-md ${on ? 'text-coral' : 'text-white'}`
    : `bg-white/90 shadow-sm backdrop-blur ${on ? 'text-coral' : 'text-ink'}`;
  return (
    <button
      type="button"
      aria-label={on ? 'Убрать из избранного' : 'В избранное'}
      aria-pressed={on}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!signedIn) {
          // избранное хранится в аккаунте — сначала вход, потом вернём на эту же страницу
          router.push(`/login?why=fav&next=${encodeURIComponent(stripBase(location.pathname) + location.search)}`);
          return;
        }
        if (!on) track('favorite', { listingId: id });
        toggleFavorite(id);
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(10);
      }}
      className={`flex h-11 w-11 items-center justify-center rounded-full transition active:scale-90 ${look} ${className}`}
    >
      <Icon name="heart" filled={on} size={21} />
    </button>
  );
}
