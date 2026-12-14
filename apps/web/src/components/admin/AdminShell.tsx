'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Kapi } from '@/components/kapi/Kapi';
import { usePathname } from 'next/navigation';
import { useAuth, useRole } from '@/lib/auth';
import { stripBase } from '@/lib/routes';
import { AdmIco, type AdmIcon } from './Dash';
import { useTickets } from '@/lib/support';

/** Рамка раздела администратора: доступ только с ролью admin */
export function AdminShell({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  const { loading, signedIn, configured, demoAdminSignIn, signOut } = useAuth();
  const role = useRole();

  if (loading) return <div className="mx-auto mt-10 h-40 max-w-[760px] animate-pulse rounded-card bg-white/60" aria-label="Загружаем" />;

  if (role !== 'admin') {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14 text-center">
        <Kapi pose="verify" height={160} />
        <h1 className="mt-4 font-display text-3xl font-bold">Раздел администратора</h1>
        <p className="mt-2 text-muted">
          {configured
            ? 'Доступ есть только у администраторов. Роль назначается вручную в базе — см. docs/AUTH_SETUP.md.'
            : 'Доступ есть только у администраторов.'}
        </p>
        {!configured && (
          <>
            <button
              type="button"
              onClick={() => {
                if (signedIn) void signOut().then(demoAdminSignIn);
                else demoAdminSignIn();
              }}
              className="btn-3d mt-6 h-12 rounded-btn bg-coral px-6 font-semibold text-white"
            >
              Демо: войти как администратор
            </button>
            <p className="mt-2 text-xs text-muted">Отдельный демо-аккаунт. Чтобы вернуться в свой — выйдите и войдите снова.</p>
          </>
        )}
        <Link href="/" className="mt-4 text-sm font-semibold text-teal-text underline underline-offset-4">
          На главную
        </Link>
      </div>
    );
  }

  return (
    <div className="adm min-h-[calc(100vh-65px)]">
      <div className="mx-auto max-w-[1440px] px-4 py-5 md:px-8 lg:grid lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-6 lg:py-6">
        <AdminNav />
        <div className="min-w-0">
          {subtitle && <p className="text-sm text-[var(--adm-muted)]">{subtitle}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-3xl font-bold md:text-4xl">{title}</h1>
            {actions}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

const NAV: { href: string; label: string; icon: AdmIcon }[] = [
  { href: '/admin', label: 'Обзор', icon: 'overview' },
  { href: '/admin/listings', label: 'Объявления', icon: 'listing' },
  { href: '/admin/users', label: 'Люди', icon: 'user' },
  { href: '/admin/ads', label: 'Реклама', icon: 'ads' },
  { href: '/admin/coupons', label: 'Купоны', icon: 'gift' },
  { href: '/admin/support', label: 'Поддержка', icon: 'support' },
];

/** Меню разделов: на компьютере — колонка слева, на телефоне — лента вбок */
function AdminNav() {
  const path = stripBase(usePathname() ?? '').replace(/\/$/, '') || '/';
  const { profile } = useAuth();
  // обращения без ответа — цифра у «Поддержки»
  const queue = useTickets('all').tickets.filter((t) => t.staffUnread && t.status !== 'closed').length;
  return (
    <aside className="lg:sticky lg:top-[85px] lg:self-start">
      <div className="adm-card mb-3 hidden items-center gap-3 p-3 lg:flex">
        <span className="adm-grad flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-[#fff]">
          {(profile?.full_name || 'А').slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{profile?.full_name || 'Администратор'}</span>
          <span className="block text-xs text-[var(--adm-muted)]">Администратор</span>
        </span>
      </div>
      <nav aria-label="Разделы админки" className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:rounded-[20px] lg:border lg:border-[var(--adm-line)] lg:bg-[var(--adm-card)] lg:shadow-[var(--adm-shadow)] lg:mb-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:p-2">
        {NAV.map((n) => {
          const on = n.href === '/admin' ? path === '/admin' : path.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={on ? 'page' : undefined}
              className={`flex shrink-0 items-center gap-2.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition lg:rounded-xl lg:border-0 lg:px-3 lg:py-2.5 ${
                on
                  ? 'border-transparent bg-[var(--adm-soft)] text-[var(--adm-ink)] shadow-[var(--adm-glow)]'
                  : 'border-[var(--adm-line)] bg-[var(--adm-card)] text-[var(--adm-muted)] hover:text-[var(--adm-ink)] lg:bg-transparent'
              }`}
            >
              <AdmIco name={n.icon} size={22} />
              {n.label}
              {n.href === '/admin/support' && queue > 0 && (
                <span className="adm-grad ml-auto min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-5 text-[#fff]">{queue}</span>
              )}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

/** Плитка с цифрой на обзоре */
export function Stat({ value, label, href, accent = false }: { value: number | string; label: string; href?: string; accent?: boolean }) {
  const body = (
    <>
      <span className={`block font-display text-3xl font-bold ${accent ? 'text-coral-text' : ''}`}>{value}</span>
      <span className="mt-1 block text-sm text-muted">{label}</span>
    </>
  );
  const cls = 'block rounded-card bg-white p-4 shadow-soft';
  return href ? (
    <Link href={href} className={`${cls} transition hover:-translate-y-0.5`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
