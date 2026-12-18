'use client';

import { useEffect, useRef, useState } from 'react';
import type { Property } from '@solnce/types';
import { FACILITIES, FACILITY_GROUPS, facilitiesOf, facilityLabel } from '@solnce/api-client';
import { Icon } from '@/components/Icon';
import { Kapi, isKapiPose } from '@/components/kapi/Kapi';

/** Сколько пунктов показываем сразу; остальное — в окне */
const TOP = 8;

const Paid = () => <span className="ml-1 whitespace-nowrap text-xs font-semibold text-coral-text">за доплату</span>;

/** «На территории» пансионата, отеля, хостела: главное + окно со всем списком по группам */
export function Territory({ p }: { p: Property }) {
  const list = facilitiesOf(p);
  const custom = p.customAmenities ?? [];
  const [open, setOpen] = useState(false);
  const total = list.length + custom.length;
  if (!total) return null;

  return (
    <section>
      <h2 className="font-display text-2xl font-bold">На территории</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {list.slice(0, TOP).map((f) => (
          <li key={f.id} className="flex items-center gap-3 rounded-btn bg-white px-4 py-3">
            <Icon name="check" className="shrink-0 text-teal-text" />
            <span>
              {facilityLabel(f.id)}
              {f.paid && <Paid />}
            </span>
          </li>
        ))}
        {list.length < TOP &&
          custom.slice(0, TOP - list.length).map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-btn bg-white px-3 py-1.5">
              <Kapi pose={isKapiPose(c.icon) ? c.icon : 'happy'} height={40} className="h-10 w-auto" />
              {c.label}
            </li>
          ))}
      </ul>
      {total > TOP && (
        <button type="button" onClick={() => setOpen(true)} className="mt-4 h-11 rounded-btn border-2 border-ink px-5 font-semibold hover:bg-white">
          Все удобства на территории ({total})
        </button>
      )}
      {open && <TerritorySheet p={p} onClose={() => setOpen(false)} />}
    </section>
  );
}

function TerritorySheet({ p, onClose }: { p: Property; onClose: () => void }) {
  const list = facilitiesOf(p);
  const custom = p.customAmenities ?? [];
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="territory-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-cream shadow-2xl outline-none sm:max-w-2xl sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id="territory-title" className="font-display text-2xl font-bold">
            На территории
          </h2>
          <button type="button" onClick={onClose} aria-label="Закрыть" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-soft hover:bg-sand-soft">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
          {FACILITY_GROUPS.map((g) => {
            const items = list.filter((f) => FACILITIES.find((x) => x.id === f.id)?.group === g.id);
            if (!items.length) return null;
            return (
              <section key={g.id} className="mt-4">
                <h3 className="font-semibold">{g.title}</h3>
                <ul className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {items.map((f) => (
                    <li key={f.id} className="flex items-start gap-2 text-sm">
                      <Icon name="check" size={16} className="mt-0.5 shrink-0 text-teal-text" />
                      <span>
                        {facilityLabel(f.id)}
                        {f.paid && <Paid />}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {custom.length > 0 && (
            <section className="mt-4">
              <h3 className="font-semibold">Ещё</h3>
              <ul className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                {custom.map((c) => (
                  <li key={c.id} className="flex items-start gap-2 text-sm">
                    <Icon name="check" size={16} className="mt-0.5 shrink-0 text-teal-text" />
                    {c.label}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
