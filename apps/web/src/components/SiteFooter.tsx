'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BRAND } from '@/lib/brand';
import { cleanPath } from '@/lib/routes';
import { Icon } from './Icon';
import { HomeLogo } from './HomeLogo';

/** Подвал сайта — только на компьютере (на телефоне внизу меню вкладок) */
export function SiteFooter() {
  const pathname = cleanPath(usePathname());
  if (pathname === '/login' || pathname === '/welcome' || pathname === '/otkrytie' || pathname.startsWith('/messages')) return null;
  const year = new Date().getFullYear();
  return (
    <footer className="mt-16 hidden border-t border-line bg-white/60 md:block">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-8 py-12 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
        <div>
          <HomeLogo className="inline-flex" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            Жильё для отдыха, жизни и бизнеса напрямую у хозяев: Без комиссии! Быстро! Удобно! Бесплатно!
          </p>
          <a
            href={BRAND.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink transition hover:border-teal hover:text-teal"
          >
            <Icon name="instagram" size={18} />
            @{BRAND.instagram}
          </a>
        </div>
        <FooterCol
          title="Гостям"
          links={[
            ['/', 'Поиск жилья'],
            ['/favorites', 'Избранное'],
            ['/trips', 'Мои поездки'],
            ['/radar', 'Радар'],
          ]}
        />
        <FooterCol
          title="Хозяевам"
          links={[
            ['/host/objects', 'Разместить жильё'],
            ['/host', 'Панель хозяина'],
            ['/host/demand', 'Спрос рядом'],
          ]}
        />
        <FooterCol
          title="Партнёрам"
          links={[
            ['/business', 'Реклама на Uplace'],
            ['/business#pansionaty', 'Пансионатам и отелям'],
            ['/business#zayavka', 'Оставить заявку'],
          ]}
        />
        <FooterCol
          title={BRAND.name}
          links={[
            ['/terms', 'Условия использования'],
            ['/privacy', 'Конфиденциальность'],
            ['/profile', 'Профиль и настройки'],
          ]}
        />
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-[1440px] px-8 py-5 text-xs text-muted">
          © {year} {BRAND.name} · Кыргызстан
        </p>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <nav aria-label={title}>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <ul className="mt-3 space-y-2">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="text-sm text-muted transition hover:text-ink">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
