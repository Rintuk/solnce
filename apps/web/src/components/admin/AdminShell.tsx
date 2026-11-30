'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Kapi } from '@/components/kapi/Kapi';
import { useAuth, useRole } from '@/lib/auth';

/** Рамка раздела администратора: доступ только с ролью admin */
export function AdminShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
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
    <div className="mx-auto max-w-[1280px] px-4 py-6 md:px-8">
      {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      <h1 className="font-display text-3xl font-bold md:text-4xl">{title}</h1>
      {children}
    </div>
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
