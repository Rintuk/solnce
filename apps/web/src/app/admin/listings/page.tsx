'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import type { HostListing } from '@solnce/types';
import { formatPrice } from '@solnce/api-client';
import { AdminShell } from '@/components/admin/AdminShell';
import { Icon } from '@/components/Icon';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { BLOCK_REASONS, allListings, approveListing, blockListing, editable, type AdminListing } from '@/lib/admin';
import { STATUS_LABEL } from '@/lib/listings';
import { useApp } from '@/lib/store';
import { closeReports, reasonLabel, useReports, type Report } from '@/lib/reports';
import { routes } from '@/lib/routes';
import { isShowcase } from '@/lib/db';

const FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'reports', label: 'Жалобы' },
  { id: 'recheck', label: 'На проверке' },
  { id: 'published', label: 'В поиске' },
  { id: 'blocked', label: 'Сняты' },
  { id: 'hidden', label: 'Скрыты' },
  { id: 'draft', label: 'Черновики' },
] as const;

const isRecheck = (r: AdminListing) => r.status === 'blocked' && !!r.listing?.moderation?.recheckRequested;

export default function AdminListingsPage() {
  return (
    <Suspense>
      <AdminListings />
    </Suspense>
  );
}

/** Модерация: все объявления, поиск, фильтр по статусу, снять / вернуть / удалить */
function AdminListings() {
  const params = useSearchParams();
  const router = useRouter();
  const { listings, saveListing } = useApp();
  const { reports, save: saveReports } = useReports();
  const openReports = (id: string) => reports.filter((r) => r.propertyId === id && r.status === 'open');
  const f = params.get('f') ?? 'all';
  const [q, setQ] = useState(params.get('q') ?? '');
  const rows = useMemo(() => allListings(listings), [listings]);
  const shown = rows.filter((r) => {
    if (f === 'reports' ? !openReports(r.id).length : f === 'recheck' ? !isRecheck(r) : f !== 'all' && r.status !== f) return false;
    const s = q.trim().toLowerCase();
    return !s || `${r.property.title} ${r.settlement} ${r.hostName} ${r.property.resort ?? ''}`.toLowerCase().includes(s);
  });
  const setF = (id: string) => router.replace(id === 'all' ? '/admin/listings' : `/admin/listings?f=${id}`, { scroll: false });

  return (
    <AdminShell title={`Объявления (${rows.length})`}>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Поиск: название, посёлок, хозяин"
        aria-label="Поиск объявлений"
        className="mt-4 h-12 w-full rounded-full border border-line bg-white px-5 outline-none focus:border-teal md:max-w-md"
      />
      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Статус">
        {FILTERS.map((x) => {
          const n = x.id === 'all' ? rows.length : x.id === 'reports' ? rows.filter((r) => openReports(r.id).length).length : x.id === 'recheck' ? rows.filter(isRecheck).length : rows.filter((r) => r.status === x.id).length;
          return (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={f === x.id}
              onClick={() => setF(x.id)}
              className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition ${f === x.id ? 'bg-ink text-white' : 'border border-line bg-white hover:border-muted'}`}
            >
              {x.label} {n > 0 && <span className={f === x.id ? 'text-white/70' : 'text-muted'}>{n}</span>}
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? (
        <p className="mt-8 text-center text-muted">Ничего не найдено</p>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {shown.map((r) => (
            <Row
              key={r.id}
              r={r}
              save={saveListing}
              complaints={openReports(r.id)}
              closeComplaints={(status) => saveReports(closeReports(reports, r.id, status))}
            />
          ))}
        </ul>
      )}
    </AdminShell>
  );
}

function Row({
  r,
  save,
  complaints,
  closeComplaints,
}: {
  r: AdminListing;
  save: (l: HostListing) => void;
  complaints: Report[];
  closeComplaints: (status: 'resolved' | 'dismissed') => void;
}) {
  const [mode, setMode] = useState<null | 'block' | 'delete'>(null);
  const [reason, setReason] = useState('');
  const recheck = isRecheck(r);
  const st = STATUS_LABEL[r.status];
  const p = r.property;
  const block = () => {
    save(blockListing(r, reason));
    // объявление снято — жалобы на него решены
    if (complaints.length) closeComplaints('resolved');
    setMode(null);
  };
  return (
    <li className="rounded-card bg-white p-3 shadow-soft">
      <div className="flex gap-3">
        <PropertyPhoto src={p.images?.[0]} tone={p.photos[0]} variant={4} className="h-20 w-24 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${recheck ? 'bg-sand-soft text-ink' : st.cls}`}>{recheck ? 'Просят проверить' : st.text}</span>
          <p className="mt-1 truncate font-semibold">{p.title || 'Без названия'}</p>
          <p className="truncate text-sm text-muted">
            {[r.settlement, p.resort, r.hostName].filter(Boolean).join(' · ')}
            {p.pricePerNight ? ` · ${formatPrice(p.pricePerNight)}` : ''}
          </p>
        </div>
      </div>
      {complaints.length > 0 && (
        <div className="mt-2 rounded-btn border border-coral/40 bg-coral-soft/50 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-coral-text">
            <Icon name="shield" size={16} /> Жалобы: {complaints.length}
          </p>
          <ul className="mt-1 space-y-1.5 text-sm">
            {complaints.map((c) => (
              <li key={c.id}>
                <span className="font-semibold">{reasonLabel(c.reason)}</span>
                {c.text && <span className="block text-ink/80">«{c.text}»</span>}
                <span className="block text-xs text-muted">
                  {c.reporterName} · {new Date(c.createdAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
                </span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => closeComplaints('dismissed')} className="btn-3d-light mt-2 h-9 rounded-btn border border-line px-3 text-xs font-semibold">
            Нарушений нет — закрыть жалобы
          </button>
        </div>
      )}
      {r.status === 'blocked' && r.listing?.moderation?.reason && <p className="mt-2 rounded-btn bg-coral-soft px-3 py-2 text-sm">Причина: {r.listing.moderation.reason}</p>}

      {isShowcase(r.id) ? (
        <p className="mt-3 text-sm text-muted">Пример из витрины — модерация не нужна.</p>
      ) : mode === 'block' ? (
        <div className="mt-3 space-y-2 rounded-btn bg-cream p-3">
          <p className="text-sm font-semibold">Почему снимаем? Хозяин увидит причину</p>
          <div className="flex flex-wrap gap-1.5">
            {BLOCK_REASONS.map((x) => (
              <button key={x} type="button" onClick={() => setReason(x)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${reason === x ? 'bg-ink text-white' : 'border border-line bg-white'}`}>
                {x}
              </button>
            ))}
          </div>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            rows={2}
            placeholder="Или своими словами"
            aria-label="Причина"
            className="w-full rounded-btn border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal"
          />
          <div className="flex gap-2">
            <button type="button" disabled={reason.trim().length < 3} onClick={block} className="btn-3d-danger h-11 flex-1 rounded-btn bg-coral-text text-sm font-semibold text-white disabled:opacity-50">
              Снять с публикации
            </button>
            <button type="button" onClick={() => setMode(null)} className="btn-3d-light h-11 rounded-btn border border-line px-4 text-sm font-semibold">
              Отмена
            </button>
          </div>
        </div>
      ) : mode === 'delete' ? (
        <div className="mt-3 rounded-btn bg-coral-soft p-3">
          <p className="text-sm font-semibold">Удалить объявление? Хозяин его больше не увидит, отменить нельзя.</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => save({ ...editable(r), status: 'deleted', updatedAt: new Date().toISOString() })}
              className="btn-3d-danger h-10 flex-1 rounded-btn bg-coral-text text-sm font-semibold text-white"
            >
              Удалить
            </button>
            <button type="button" onClick={() => setMode(null)} className="btn-3d-light h-10 rounded-btn border border-line px-4 text-sm font-semibold">
              Отмена
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={routes.property(r.id)} className="btn-3d-light flex h-10 items-center gap-1.5 rounded-btn border border-line px-3 text-sm font-semibold">
            <Icon name="search" size={16} /> Открыть
          </Link>
          {r.status === 'blocked' ? (
            <button type="button" onClick={() => save(approveListing(r))} className="btn-3d-teal h-10 rounded-btn bg-teal-text px-3 text-sm font-semibold text-white">
              Вернуть в поиск
            </button>
          ) : (
            r.status !== 'draft' && (
              <button
                type="button"
                onClick={() => {
                  // причина из жалобы подставляется сразу
                  setReason(complaints[0] ? reasonLabel(complaints[0].reason) : '');
                  setMode('block');
                }}
                className="btn-3d-light h-10 rounded-btn border border-line px-3 text-sm font-semibold text-coral-text"
              >
                Снять с публикации
              </button>
            )
          )}
          <button type="button" onClick={() => setMode('delete')} aria-label="Удалить объявление" className="btn-3d-light ml-auto flex h-10 w-10 items-center justify-center rounded-btn border border-line text-coral-text">
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </li>
  );
}
