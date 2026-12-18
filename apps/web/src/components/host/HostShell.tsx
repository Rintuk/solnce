'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Kapi } from '@/components/kapi/Kapi';
import { useAuth, useRole } from '@/lib/auth';
import { cleanPath } from '@/lib/routes';

/**
 * Общая рамка раздела хозяина (Панель, Объекты, Статистика):
 * гостю — «это раздел для хозяев», без входа — пример с кнопкой «Войти».
 */
export function HostShell({ title, subtitle, children, bare = false, showTitle = false }: { title?: string; subtitle?: string; children: ReactNode; bare?: boolean; showTitle?: boolean }) {
  const { signedIn, loading } = useAuth();
  const role = useRole();
  const pathname = cleanPath(usePathname());

  // Аккаунт гостя: роль выбирается при регистрации и не переключается
  if (!loading && signedIn && role !== 'host') {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14 text-center">
        <Kapi pose="happy" height={160} />
        <h1 className="mt-4 font-display text-3xl font-bold">Это раздел для хозяев</h1>
        <p className="mt-2 text-muted">Ваш аккаунт — для поиска жилья. Давайте найдём, где отдохнуть!</p>
        <Link href="/" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
          К поиску жилья
        </Link>
      </div>
    );
  }

  // Крупный заголовок разделов не показываем: раздел и так виден в меню. Для экранного диктора — скрытый h1
  const heading = showTitle ? (
    <>
      {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      {title && <h1 className="font-display text-3xl font-bold md:text-4xl">{title}</h1>}
    </>
  ) : (
    title && <h1 className="sr-only">{title}</h1>
  );
  const banner = !loading && !signedIn && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-sand-soft p-4">
          <p className="text-sm">Это пример раздела хозяина. Войдите, чтобы разместить своё жильё и получать запросы от гостей.</p>
          <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="btn-3d flex h-11 items-center rounded-btn bg-coral px-5 text-sm font-semibold text-white">
            Войти
          </Link>
        </div>
  );
  // пока вход проверяется — без содержимого: иначе на секунду видны нули и пустые списки
  if (loading)
    return bare ? null : (
      <div className="mx-auto min-h-[60vh] max-w-[1280px] px-4 py-6 md:px-8">
        {heading}
      </div>
    );
  // bare — страница со своей раскладкой (редактор объявления)
  if (bare)
    return (
      <>
        {banner && <div className="mx-auto max-w-3xl px-4 pt-4 md:px-8">{banner}</div>}
        {children}
      </>
    );
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 md:px-8">
      {banner}
      {heading}
      {children}
    </div>
  );
}
