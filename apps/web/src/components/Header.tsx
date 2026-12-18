'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth, useRole } from '@/lib/auth';
import { HomeLogo } from './HomeLogo';
import { Icon, type IconName } from './Icon';
import { cleanPath } from '@/lib/routes';
import { useNotifications } from '@/lib/notifications';
import { useChatUnread } from '@/lib/chats';
import { radarExpired, useRadars } from '@/lib/radars';
import { plural } from '@solnce/api-client';
import { Avatar as AvatarPic } from './Avatar';

export function Header() {
  const pathname = cleanPath(usePathname());
  const role = useRole();
  const { signedIn } = useAuth();
  const chatUnread = useChatUnread();
  if (pathname === '/login' || pathname === '/welcome' || pathname === '/otkrytie') return null;
  const isHost = role === 'host';
  const isAdmin = role === 'admin';
  // раздел для рекламодателей — своя простая шапка: логотип и «Оставить заявку», без поиска жилья и меню гостя
  if (pathname === '/business' || pathname.startsWith('/business/')) {
    return (
      <header className="sticky top-0 z-40 border-b border-line bg-cream/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 md:px-8">
          <HomeLogo href="/" />
          <Link href="/business" className="hidden rounded-full bg-teal-soft px-3 py-1 text-sm font-semibold text-teal-text sm:inline">
            Для бизнеса
          </Link>
          <Link href="/business#zayavka" className="btn-3d ml-auto flex h-11 items-center rounded-btn bg-coral px-4 text-sm font-semibold text-white hover:bg-coral-dark md:px-5 md:text-base">
            Оставить заявку
          </Link>
        </div>
      </header>
    );
  }
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-4 py-3 md:px-8">
        <HomeLogo />
        {!isHost && !isAdmin && pathname !== '/' && (
        <Link
          href="/#poisk"
          className="ml-2 hidden min-w-0 flex-1 items-center gap-3 rounded-full border border-line bg-white px-4 py-2 shadow-soft transition hover:border-teal lg:flex lg:max-w-md"
        >
          <Icon name="search" size={20} className="text-teal-text" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-sm font-semibold">Поиск места</span>
            <span className="truncate text-xs text-muted">Город, даты, гости</span>
          </span>
        </Link>
        )}
        <nav aria-label="Основное меню" className="ml-auto hidden items-center gap-1 md:flex">
          {isAdmin ? (
            <>
              <HeaderLink href="/admin" icon="panel" label="Обзор" />
              <HeaderLink href="/admin/listings" icon="home" label="Объявления" />
              <HeaderLink href="/admin/users" icon="users" label="Люди" />
              <HeaderLink href="/admin/ads" icon="megaphone" label="Реклама" />
            </>
          ) : isHost ? (
            <>
              <HeaderLink href="/host" icon="panel" label="Панель" />
              <HeaderLink href="/host/objects" icon="home" label="Объекты" />
              <HeaderLink href="/host/occupancy" icon="calendar" label="Занятость" />
              <HeaderLink href="/host/stats" icon="chart" label="Статистика" />
              <HeaderLink href="/host/demand" icon="radar" label="Спрос рядом" />
              {/* посмотреть, как объект выглядит в поиске у гостей */}
              <HeaderLink href="/" icon="search" label="Поиск жилья" />
            </>
          ) : signedIn ? (
            <>
              <HeaderLink href="/favorites" icon="heart" label="Избранное" />
              <HeaderLink href="/trips" icon="suitcase" label="Поездки" />
            </>
          ) : null}
          {/* не вошёл — в меню только «Войти»: избранное, поездки, чат и радар живут в аккаунте */}
          {signedIn && !isAdmin && <HeaderLink href="/messages" icon="chat" label="Сообщения" count={chatUnread} />}
          {signedIn && !isHost && !isAdmin && <RadarLink />}
          <RadarIndicator />
          <Bell chat={chatUnread} />
          <Avatar className="ml-1" />
        </nav>
        <div className="ml-auto flex items-center gap-1 md:hidden">
          {isHost && (
            <Link href="/" aria-label="Поиск жилья — как видят гости" className={`flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-white ${pathname === '/' ? 'text-coral-text' : 'text-ink'}`}>
              <Icon name="search" size={22} />
            </Link>
          )}
          <RadarIndicator />
          <Bell chat={chatUnread} />
          <Avatar className="" />
        </div>
      </div>
    </header>
  );
}

/** Сколько радаров гостя сейчас следят (включены и даты не прошли) */
function useWatching(): number {
  const { signedIn } = useAuth();
  const role = useRole();
  const { items } = useRadars();
  if (!signedIn || role !== 'guest') return 0;
  return items.filter((r) => r.active && !radarExpired(r)).length;
}

/** Ссылка «Радар» в меню — когда радар включён, её заменяет живой значок рядом с колокольчиком */
function RadarLink() {
  return useWatching() > 0 ? null : <HeaderLink href="/radar" icon="radar" label="Радар" />;
}

/** Живой значок радара: бежит луч, мигает засечка, расходится волна. Виден, только когда радар включён */
function RadarIndicator() {
  const n = useWatching();
  const pathname = cleanPath(usePathname());
  if (!n) return null;
  return (
    <Link
      href="/radar"
      aria-label={`Радар следит: ${n} ${plural(n, ['поиск', 'поиска', 'поисков'])}`}
      title={`Радар следит за ${n} ${plural(n, ['поиском', 'поисками', 'поисками'])}`}
      className={`relative flex h-11 w-11 items-center justify-center rounded-full transition [@media(hover:hover)]:hover:bg-teal-soft ${pathname === '/radar' ? 'ring-2 ring-teal/30' : ''}`}
    >
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" className="overflow-visible">
        <defs>
          <radialGradient id="rdr-face" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#E3F5F2" />
            <stop offset="1" stopColor="#C4ECE5" />
          </radialGradient>
          <linearGradient id="rdr-beam" x1="12" y1="12" x2="21" y2="5" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#00A896" stopOpacity="0.95" />
            <stop offset="1" stopColor="#00A896" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* расходящаяся волна */}
        <circle className="radar-ping" cx="12" cy="12" r="10" fill="none" stroke="#00A896" strokeWidth="1.4" />
        {/* экран */}
        <circle cx="12" cy="12" r="10" fill="url(#rdr-face)" stroke="#00796B" strokeWidth="1.6" />
        <circle cx="12" cy="12" r="6.4" fill="none" stroke="#00796B" strokeOpacity="0.35" strokeWidth="1" />
        <circle cx="12" cy="12" r="2.9" fill="none" stroke="#00796B" strokeOpacity="0.3" strokeWidth="1" />
        <path d="M12 2.6V21.4M2.6 12H21.4" stroke="#00796B" strokeOpacity="0.18" strokeWidth="0.8" />
        {/* бегущий луч */}
        <g className="radar-sweep">
          <path d="M12 12 L12 2.2 A9.8 9.8 0 0 1 20.5 7.1 Z" fill="url(#rdr-beam)" />
          <path d="M12 12 L20.5 7.1" stroke="#00A896" strokeWidth="1.5" strokeLinecap="round" />
        </g>
        {/* засечка — найденное жильё */}
        <circle className="radar-blip" cx="7.3" cy="15.4" r="1.7" fill="#FF6B4A" />
        <circle cx="12" cy="12" r="1.5" fill="#0A2F35" />
      </svg>
      {n > 1 && (
        <span className="absolute bottom-1 right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-teal-text px-1 text-[10px] font-bold text-white ring-2 ring-cream">
          {n}
        </span>
      )}
    </Link>
  );
}

/** Колокольчик: непрочитанные уведомления + непрочитанные сообщения чата (сами сообщения в списке — одной строкой) */
function Bell({ chat = 0 }: { chat?: number }) {
  const { signedIn } = useAuth();
  const { unread: notes } = useNotifications();
  const unread = notes + chat;
  const pathname = cleanPath(usePathname());
  if (!signedIn) return null;
  return (
    <Link
      href="/notifications"
      aria-label={unread ? `Уведомления: ${unread} новых` : 'Уведомления'}
      className={`relative flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-white ${pathname === '/notifications' ? 'bg-white text-teal-text' : ''}`}
    >
      <Icon name="bell" size={21} />
      {unread > 0 && (
        <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-coral px-1 text-[11px] font-bold text-white ring-2 ring-cream">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}

/** Активна ли вкладка: «/» и «/host» — только точное совпадение, иначе по началу адреса */
function isActive(pathname: string, href: string): boolean {
  return href === '/' || href === '/host' || href === '/admin' ? pathname === href : pathname.startsWith(href);
}

const AVATAR_CACHE = 'uplace-avatar-v1';

/** Аватар в шапке: инициалы после входа, иначе кнопка «Войти» */
function Avatar({ className }: { className: string }) {
  const { signedIn, profile, loading } = useAuth();
  // последний аватар — чтобы пока проверяется вход, в кружке была буква, а не пусто
  const [last, setLast] = useState<{ src: string | null; name: string | null } | null>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(AVATAR_CACHE);
      if (raw) setLast(JSON.parse(raw));
    } catch {
      /* нет доступа к хранилищу */
    }
  }, []);
  const name = profile?.full_name || profile?.email || profile?.telegram_username || null;
  useEffect(() => {
    if (loading) return;
    try {
      if (signedIn && name) localStorage.setItem(AVATAR_CACHE, JSON.stringify({ src: profile?.avatar_url ?? null, name }));
      else if (!signedIn) localStorage.removeItem(AVATAR_CACHE);
    } catch {
      /* нет доступа к хранилищу */
    }
  }, [loading, signedIn, name, profile?.avatar_url]);
  if (loading || (signedIn && !profile))
    return last ? (
      <span className={`flex h-11 w-11 items-center justify-center rounded-full ${className}`} aria-hidden="true">
        <AvatarPic src={last.src} name={last.name} className="h-full w-full bg-sand font-display text-lg font-bold" />
      </span>
    ) : (
      <span className={`h-11 w-11 rounded-full bg-sand/60 ${className}`} aria-hidden="true" />
    );
  if (!signedIn)
    return (
      <Link href="/login" className={`btn-3d flex h-11 items-center rounded-full bg-coral px-4 text-sm font-semibold text-white ${className}`}>
        Войти
      </Link>
    );
  return (
    <Link href="/profile" aria-label="Профиль" className={`flex h-11 w-11 items-center justify-center rounded-full ${className}`}>
      <AvatarPic src={profile?.avatar_url} name={profile?.full_name} fallbackName={profile?.email ?? profile?.telegram_username} className="h-full w-full bg-sand font-display text-lg font-bold" />
    </Link>
  );
}

/** Счётчик на значке: 1…99, дальше «99+» */
function CountBadge({ n, className = '' }: { n: number; className?: string }) {
  if (n <= 0) return null;
  return (
    <span aria-hidden="true" className={`absolute flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-coral px-1 text-[10.5px] font-bold leading-none text-[#fff] ring-2 ring-white ${className}`}>
      {n > 99 ? '99+' : n}
    </span>
  );
}

function HeaderLink({ href, icon, label, count = 0 }: { href: string; icon: IconName; label: string; count?: number }) {
  const pathname = cleanPath(usePathname());
  const active = isActive(pathname, href);
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      aria-label={count ? `${label}: ${count} непрочитанных` : undefined}
      className={`relative flex h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold transition hover:bg-white ${active ? 'text-coral-text' : 'text-ink'}`}
    >
      <CountBadge n={count} className="left-6 top-1" />
      <Icon name={icon} size={20} />
      <span className="hidden xl:inline">{label}</span>
    </Link>
  );
}

/** Цветные иконки нижнего меню (контур #0A2F35 + заливки бренда) */
const TONE_ICONS: Record<string, React.ReactNode> = {
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" fill="#E9D8A6" fillOpacity=".35" />
      <path d="M15.3 15.3L20 20" stroke="#00A896" strokeWidth="2.6" />
      <circle cx="16.5" cy="5" r="2.6" fill="#FF6B4A" stroke="none" />
    </>
  ),
  heart: <path d="M12 20.5s-7.5-4.8-9.2-9.4C1.5 7.5 4.2 4.5 7.5 4.5c2 0 3.6 1 4.5 2.5.9-1.5 2.5-2.5 4.5-2.5 3.3 0 6 3 4.7 6.6-1.7 4.6-9.2 9.4-9.2 9.4z" fill="#FF6B4A" />,
  suitcase: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2.5" fill="#E9D8A6" />
      <path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2" />
      <rect x="6.5" y="10" width="4" height="3.5" rx=".8" fill="#00A896" stroke="none" />
      <rect x="13" y="13.5" width="4" height="3.5" rx=".8" fill="#00A896" stroke="none" />
    </>
  ),
  chat: (
    <>
      <path d="M14 10.5h5.5a2 2 0 0 1 2 2v5l1 3-3.2-1.6H14a2 2 0 0 1-2-2v-4.4a2 2 0 0 1 2-2z" fill="#00A896" />
      <path d="M4 3.5h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H8l-4 3v-11a2 2 0 0 1 2-2z" fill="#FFFFFF" />
      <circle cx="7.3" cy="8.5" r=".9" fill="#0A2F35" stroke="none" />
      <circle cx="10" cy="8.5" r=".9" fill="#0A2F35" stroke="none" />
      <circle cx="12.7" cy="8.5" r=".9" fill="#0A2F35" stroke="none" />
    </>
  ),
  panel: (
    <>
      <rect x="3" y="3.5" width="8" height="8" rx="2" fill="#00A896" />
      <rect x="13" y="3.5" width="8" height="5" rx="2" fill="#E9D8A6" />
      <rect x="13" y="10.5" width="8" height="10" rx="2" fill="#FFFFFF" />
      <rect x="3" y="13.5" width="8" height="7" rx="2" fill="#E9D8A6" />
      <circle cx="19.5" cy="4" r="2.4" fill="#FF6B4A" stroke="none" />
    </>
  ),
  chart: (
    <>
      <path d="M3.5 20.5h17" />
      <rect x="5" y="12" width="3.5" height="8.5" rx="1" fill="#E9D8A6" />
      <rect x="10.25" y="8" width="3.5" height="12.5" rx="1" fill="#00A896" />
      <rect x="15.5" y="4" width="3.5" height="16.5" rx="1" fill="#FF6B4A" />
    </>
  ),
  home: (
    <>
      <path d="M3.5 11L12 3.8 20.5 11" />
      <path d="M5.5 9.5V20h13V9.5" fill="#E9D8A6" />
      <rect x="10" y="13.5" width="4" height="6.5" rx=".8" fill="#00A896" />
      <circle cx="18" cy="4.5" r="2.4" fill="#FF6B4A" stroke="none" />
    </>
  ),
  users: (
    <>
      <path d="M2.8 19.5c.7-3.3 3-5.2 5.9-5.2s5.2 1.9 5.9 5.2z" fill="#00A896" />
      <circle cx="8.7" cy="8.6" r="3.2" fill="#E9D8A6" />
      <path d="M15.2 14.4c3 .1 5.2 1.9 6 5.1h-5" fill="#FFFFFF" />
      <circle cx="16.6" cy="9.2" r="2.6" fill="#FFFFFF" />
    </>
  ),
  ads: (
    <>
      <path d="M3.5 10v4.5h3.2l7.8 4.5V5.5L6.7 10z" fill="#E9D8A6" />
      <path d="M6.7 14.5l1.3 5h2.6l-1-4.2" fill="#FFFFFF" />
      <path d="M17.5 9.2c1.2.8 1.2 4.8 0 5.6" />
      <circle cx="20" cy="5" r="2.4" fill="#FF6B4A" stroke="none" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="12" r="9.5" fill="#FFFFFF" />
      <path d="M5.6 19c1.2-3 3.6-4.5 6.4-4.5s5.2 1.5 6.4 4.5" fill="#00A896" />
      <circle cx="12" cy="9.5" r="3.4" fill="#E9D8A6" />
    </>
  ),
};

function ToneIcon({ name }: { name: string }) {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#0A2F35" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {TONE_ICONS[name]}
    </svg>
  );
}

type Tab = { href: string; icon: string; label: string };
/** Меню гостя (ищет жильё) */
const GUEST_TABS: Tab[] = [
  { href: '/', icon: 'search', label: 'Поиск' },
  { href: '/favorites', icon: 'heart', label: 'Избранное' },
  { href: '/trips', icon: 'suitcase', label: 'Поездки' },
  { href: '/messages', icon: 'chat', label: 'Чат' },
  { href: '/profile', icon: 'user', label: 'Профиль' },
];
/** Меню хозяина: роль выбирается при регистрации, переключателя нет */
const HOST_TABS: Tab[] = [
  { href: '/host', icon: 'panel', label: 'Панель' },
  { href: '/host/objects', icon: 'home', label: 'Объекты' },
  { href: '/host/stats', icon: 'chart', label: 'Статистика' },
  { href: '/messages', icon: 'chat', label: 'Чат' },
  { href: '/profile', icon: 'user', label: 'Профиль' },
];

/** Меню гостя, который не вошёл: поиск и вход */
const GUEST_OUT_TABS: Tab[] = [
  { href: '/', icon: 'search', label: 'Поиск' },
  { href: '/login', icon: 'user', label: 'Войти' },
];

/** Меню администратора */
const ADMIN_TABS: Tab[] = [
  { href: '/admin', icon: 'panel', label: 'Обзор' },
  { href: '/admin/listings', icon: 'home', label: 'Объявления' },
  { href: '/admin/users', icon: 'users', label: 'Люди' },
  { href: '/admin/ads', icon: 'ads', label: 'Реклама' },
  { href: '/profile', icon: 'user', label: 'Профиль' },
];

/** Нижнее меню для телефонов: «парящий остров» с круглыми медальонами */
export function BottomNav() {
  const pathname = cleanPath(usePathname());
  const role = useRole();
  const { signedIn, loading } = useAuth();
  const tabs = role === 'host' ? HOST_TABS : role === 'admin' ? ADMIN_TABS : signedIn || loading ? GUEST_TABS : GUEST_OUT_TABS;
  const chatUnread = useChatUnread();
  // на экранах со своей нижней панелью (бронь, объект, редактор объявления) меню не показываем
  if (pathname === '/login' || pathname === '/welcome' || pathname === '/otkrytie' || pathname === '/business' || pathname.startsWith('/business/') || pathname.startsWith('/booking') || pathname === '/c' || pathname === '/promo' || pathname.startsWith('/property') || pathname.startsWith('/host/objects/edit')) return null;
  return (
    <nav
      aria-label="Навигация"
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(8px,calc(env(safe-area-inset-bottom)-8px))] md:hidden"
    >
      <div className={`grid ${tabs.length === 2 ? 'grid-cols-2' : tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-5'} rounded-[26px] bg-white px-1 pb-1.5 pt-2 shadow-[0_8px_24px_rgba(10,47,53,0.14)]`}>
        {tabs.map((t) => {
          const active = isActive(pathname, t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? 'page' : undefined}
              aria-label={t.href === '/messages' && chatUnread ? `${t.label}: ${chatUnread} непрочитанных` : undefined}
              className="flex min-w-0 flex-col items-center gap-0.5"
            >
              <span
                className={`relative flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white transition ${
                  active
                    ? 'shadow-[0_0_0_2px_rgba(0,168,150,0.22),0_6px_16px_rgba(0,168,150,0.4)]'
                    : 'shadow-[0_3px_10px_rgba(10,47,53,0.10)]'
                }`}
              >
                <ToneIcon name={t.icon} />
                {t.href === '/messages' && <CountBadge n={chatUnread} className="-right-1.5 -top-1" />}
              </span>
              <span className={`max-w-full truncate text-[11px] leading-tight ${active ? 'font-bold text-teal-text' : 'font-medium text-ink'}`}>{t.label}</span>
              <span className={`h-1 w-1 rounded-full bg-coral ${active ? '' : 'invisible'}`} aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
