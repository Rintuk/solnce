'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { formatNumber, formatPrice, hasRooms, plural } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { PropertyPhoto } from '@/components/PropertyPhoto';
import { HostShell } from '@/components/host/HostShell';
import { Kapi } from '@/components/kapi/Kapi';
import { STATUS_LABEL, newDraft, publishIssues } from '@/lib/listings';
import { useOwnListings } from '@/lib/useOwnListings';
import { routes } from '@/lib/routes';
import { AfterPause } from '@/components/AfterPause';
import { ShareListing } from '@/components/ShareListing';

/** Мои объекты: объявления хозяина, добавление и переход к редактированию */
export default function HostObjectsPage() {
  const router = useRouter();
  const { items: live, ready, ownerId, hostName, saveListing, removeListing } = useOwnListings();
  const [confirm, setConfirm] = useState<string | null>(null);
  const [share, setShare] = useState<string | null>(null);
  // Пока открывается редактор, список «замораживаем»: иначе новый пустой черновик успевал мелькнуть карточкой
  const [frozen, setFrozen] = useState<typeof live | null>(null);
  const items = frozen ?? live;

  const add = () => {
    if (!ownerId) return router.push('/login?why=host&next=/host/objects');
    if (frozen) return;
    setFrozen(live);
    const d = newDraft(ownerId, hostName);
    saveListing(d);
    router.push(routes.edit(d.id, 'place'));
  };
  const empty = Boolean(ready && ownerId && items.length === 0);

  return (
    <HostShell title={ready && ownerId ? `Мои объекты (${items.length})` : 'Мои объекты'}>
      {/* объектов нет — кнопка под Капи, есть — сверху над списком */}
      {!empty && (
        <button
          type="button"
          onClick={add}
          className="btn-3d mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-coral font-semibold text-white hover:bg-coral-dark md:w-auto md:px-8"
        >
          {frozen ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Icon name="plus" size={18} />} Добавить объект
        </button>
      )}

      {empty && (
        <AfterPause ms={700}>
          <div className="mt-8 flex flex-col items-center text-center">
            <Kapi pose="happy" height={140} />
            <p className="mt-3 font-semibold">Пока нет объявлений</p>
            <p className="text-sm text-muted">Добавьте первое и станьте одним из первых хозяев Uplace. Капи поможет по шагам, это займёт минут 10.</p>
            <button
              type="button"
              onClick={add}
              className="btn-3d mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-coral font-semibold text-white hover:bg-coral-dark sm:w-auto sm:px-8"
            >
              {frozen ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Icon name="plus" size={18} />} Добавить объект
            </button>
          </div>
        </AfterPause>
      )}

      <ul className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {items.map((it) => {
          const p = it.property;
          const st = STATUS_LABEL[it.status];
          const left = it.listing && it.status === 'draft' ? publishIssues(it.listing).length : 0;
          return (
            <li key={it.id} className="overflow-hidden rounded-card bg-white shadow-soft">
              <Link href={routes.object(it.id)} className="flex gap-4 p-3 transition hover:bg-cream/60">
                <PropertyPhoto src={p.images?.[0]} tone={p.photos[0]} variant={4} className="h-24 w-28 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 py-0.5">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${st.cls}`}>{it.listing?.moderation?.recheckRequested && it.status === 'blocked' ? 'На проверке у модератора' : st.text}</span>
                  <p className="mt-1 truncate font-semibold">{p.title || 'Без названия'}</p>
                  <p className="text-sm text-muted">
                    {p.pricePerNight ? `${hasRooms(p) ? 'от ' : ''}${formatPrice(p.pricePerNight)} / сутки` : 'Цена не указана'}
                    {p.city ? ` · ${p.city}` : ''}
                  </p>
                  {it.status === 'draft' ? (
                    <p className="mt-1 text-sm font-medium text-coral-text">{left ? `Осталось заполнить: ${left}` : 'Готово к публикации'}</p>
                  ) : (
                    <p className="mt-1 text-sm">
                      {formatNumber(it.views)} просмотров · {it.requests} {plural(it.requests, ['запрос', 'запроса', 'запросов'])}
                    </p>
                  )}
                </div>
                <Icon name="chevron" size={18} className="mt-1 shrink-0 text-muted" />
              </Link>
              {it.status === 'published' && (
                <div className="flex gap-2 border-t border-line p-3">
                  <button
                    type="button"
                    onClick={() => setShare(it.id)}
                    className="btn-3d-light flex h-10 flex-1 items-center justify-center gap-2 rounded-btn border border-line bg-white text-sm font-semibold hover:bg-cream"
                  >
                    <Icon name="share" size={16} />
                    Поделиться · QR
                  </button>
                  <Link
                    href={routes.promote(it.id)}
                    className="btn-3d flex h-10 flex-1 items-center justify-center gap-2 rounded-btn bg-coral text-sm font-semibold text-white hover:bg-coral-dark"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 19V5M5 12l7-7 7 7" />
                    </svg>
                    Продвинуть
                  </Link>
                </div>
              )}
              {it.status === 'draft' && (
                <div className="border-t border-line p-3">
                  {confirm === it.id ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mr-auto text-sm font-semibold">Удалить черновик навсегда?</span>
                      <button type="button" onClick={() => setConfirm(null)} className="btn-3d-light h-10 rounded-btn border border-line bg-white px-4 text-sm font-semibold">
                        Отмена
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          removeListing(it.id);
                          setConfirm(null);
                        }}
                        className="btn-3d-danger flex h-10 items-center gap-1.5 rounded-btn bg-coral px-4 text-sm font-semibold text-white"
                      >
                        <TrashIcon />
                        Удалить
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirm(it.id)}
                      className="btn-3d-light flex h-10 w-full items-center justify-center gap-2 rounded-btn border border-coral/40 bg-white text-sm font-semibold text-coral-text hover:bg-coral-soft"
                    >
                      <TrashIcon />
                      Удалить черновик
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {(() => {
        const it = share ? items.find((x) => x.id === share) : null;
        return it ? <ShareListing property={it.property} onClose={() => setShare(null)} /> : null;
      })()}
    </HostShell>
  );
}

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
    </svg>
  );
}
