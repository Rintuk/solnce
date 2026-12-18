'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from './Logo';
import { BRAND } from '@/lib/brand';
import { useRole } from '@/lib/auth';
import { cleanPath } from '@/lib/routes';

/**
 * Логотип-ссылка «на главную»: хозяину — панель, администратору — админка, гостю — главная.
 * Уже на этой странице — плавно наверх (иначе нажатие «ничего не делает»).
 */
export function HomeLogo({ href: fixed, className = '' }: { href?: string; className?: string }) {
  const role = useRole();
  const pathname = cleanPath(usePathname());
  const href = fixed ?? (role === 'host' ? '/host' : role === 'admin' ? '/admin' : '/');
  return (
    <Link
      href={href}
      aria-label={`${BRAND.name} — на главную`}
      className={`shrink-0 ${className}`}
      onClick={(e) => {
        if (pathname !== href) return;
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
    >
      <Logo />
    </Link>
  );
}
