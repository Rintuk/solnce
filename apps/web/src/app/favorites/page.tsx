'use client';

import { PageTitle } from '@/components/PageTitle';
import Link from 'next/link';
import { getProperties } from '@solnce/api-client';
import { PropertyCard } from '@/components/PropertyCard';
import { KitIcon } from '@/components/Icon';
import { useApp } from '@/lib/store';
import { useAuth } from '@/lib/auth';
import { Kapi } from '@/components/kapi/Kapi';
import { AfterPause } from '@/components/AfterPause';

export default function FavoritesPage() {
  const { favorites } = useApp();
  const { signedIn, loading } = useAuth();
  const items = getProperties().filter((p) => favorites.includes(p.id));
  if (loading) return <div className="mx-auto mt-10 h-40 max-w-[760px] animate-pulse rounded-card bg-white/60" aria-label="Загружаем" />;
  if (!signedIn)
    return (
      <div className="mx-auto max-w-[760px] px-4 py-6 md:px-8">
        <PageTitle icon="heart" tone="coral">Избранное</PageTitle>
        <div className="mt-6 flex flex-col items-center rounded-card bg-white p-8 text-center shadow-soft">
          <Kapi pose="happy" height={140} className="h-[140px] w-auto" />
          <p className="mt-4 font-display text-2xl font-bold">Избранное хранится в аккаунте</p>
          <p className="mt-2 max-w-sm text-muted">Войди — и понравившиеся места сохранятся в твоём аккаунте.</p>
          <Link href="/login?next=/favorites" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
            Войти или зарегистрироваться
          </Link>
        </div>
      </div>
    );
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 md:px-8">
      <PageTitle icon="heart" tone="coral">Избранное</PageTitle>
      {items.length === 0 ? (
        <AfterPause ms={700}>
          <div className="mt-10 flex flex-col items-center rounded-card bg-white p-10 text-center shadow-soft">
            <KitIcon name="icon_heart" size={56} />
            <p className="mt-4 font-display text-2xl font-bold">Пока пусто</p>
            <p className="mt-2 max-w-sm text-muted">Нажимайте на сердечко в карточках — понравившиеся места появятся здесь.</p>
            <Link href="/" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
              Найти жильё
            </Link>
          </div>
        </AfterPause>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      )}
    </div>
  );
}
