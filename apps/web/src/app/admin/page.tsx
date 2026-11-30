'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { bookingRequests } from '@solnce/api-client';
import { AdminShell, Stat } from '@/components/admin/AdminShell';
import { Icon } from '@/components/Icon';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { allListings } from '@/lib/admin';
import { adIsLive, useAds } from '@/lib/ads';
import { readDemoUsers, type DemoUsers } from '@/lib/auth';
import { STATUS_LABEL } from '@/lib/listings';
import { useApp } from '@/lib/store';
import { useReports } from '@/lib/reports';

/** Обзор для администратора: что требует внимания и общие цифры */
export default function AdminHome() {
  const { listings, bookings } = useApp();
  const { ads } = useAds();
  const { reports } = useReports();
  const complaints = reports.filter((r) => r.status === 'open');
  const complained = new Set(complaints.map((r) => r.propertyId)).size;
  const [users, setUsers] = useState<DemoUsers>({});
  useEffect(() => setUsers(readDemoUsers()), []);

  const rows = useMemo(() => allListings(listings), [listings]);
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const recheck = rows.filter((r) => r.status === 'blocked' && r.listing?.moderation?.recheckRequested);
  const fresh = rows.filter((r) => r.status === 'published' && r.listing).slice(0, 5);
  const people = Object.values(users);
  const requests = bookings.length + bookingRequests.length;

  return (
    <AdminShell title="Обзор" subtitle="Панель администратора">
      {complaints.length > 0 && (
        <Link href="/admin/listings?f=reports" className="mt-5 flex items-center gap-3 rounded-card bg-coral-soft p-4 font-semibold text-coral-text">
          <Icon name="shield" />
          <span className="flex-1">
            Новые жалобы: {complaints.length} на {complained} {complained === 1 ? 'объявление' : complained < 5 ? 'объявления' : 'объявлений'}
          </span>
          <Icon name="chevron" size={18} />
        </Link>
      )}
      {recheck.length > 0 && (
        <Link href="/admin/listings?f=recheck" className="mt-5 flex items-center gap-3 rounded-card bg-coral-soft p-4 font-semibold text-coral-text">
          <Icon name="shield" />
          <span className="flex-1">Хозяева исправили и просят проверить: {recheck.length}</span>
          <Icon name="chevron" size={18} />
        </Link>
      )}

      <h2 className="mt-6 font-semibold">Объявления</h2>
      <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat value={count('published')} label="в поиске" href="/admin/listings?f=published" />
        <Stat value={count('hidden')} label="скрыты хозяевами" href="/admin/listings?f=hidden" />
        <Stat value={count('draft')} label="черновики" href="/admin/listings?f=draft" />
        <Stat value={count('blocked')} label="сняты модератором" href="/admin/listings?f=blocked" accent={count('blocked') > 0} />
      </div>

      <h2 className="mt-6 font-semibold">Люди и активность</h2>
      <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat value={people.filter((u) => u.role === 'guest').length} label="гостей" href="/admin/users?f=guest" />
        <Stat value={people.filter((u) => u.role === 'host').length} label="хозяев" href="/admin/users?f=host" />
        <Stat value={people.filter((u) => u.blocked).length} label="заблокировано" href="/admin/users?f=blocked" />
        <Stat value={requests} label="запросов на бронь" />
      </div>

      <h2 className="mt-6 font-semibold">Реклама</h2>
      <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat value={ads.filter((a) => adIsLive(a)).length} label="показывается" href="/admin/ads" />
        <Stat value={ads.filter((a) => !adIsLive(a)).length} label="свободных мест" href="/admin/ads" />
      </div>

      {fresh.length > 0 && (
        <section className="mt-6 rounded-card bg-white p-4 shadow-soft">
          <h2 className="font-semibold">Недавно опубликованы</h2>
          <ul className="mt-3 divide-y divide-line">
            {fresh.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/listings?q=${encodeURIComponent(r.property.title)}`} className="flex items-center gap-3 py-2.5">
                  <PropertyPhoto src={r.property.images?.[0]} tone={r.property.photos[0]} variant={4} className="h-12 w-14 shrink-0 rounded-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.property.title || 'Без названия'}</span>
                    <span className="text-xs text-muted">
                      {r.settlement} · {r.hostName}
                    </span>
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_LABEL[r.status].cls}`}>{STATUS_LABEL[r.status].text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-6 text-xs text-muted">Демо-режим: данные этого браузера. После подключения Supabase здесь будут все пользователи и объявления.</p>
    </AdminShell>
  );
}
