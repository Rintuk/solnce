'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { useAuth } from '@/lib/auth';
import { usePush } from '@/lib/push';

/** Хозяину: присылать уведомление, когда появляется новый «Спрос рядом» */
export function DemandNotifyToggle() {
  const { profile, updateProfile, configured } = useAuth();
  const { state } = usePush();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (profile?.role !== 'host') return null;
  const on = !!profile.notify_demand;

  const toggle = async () => {
    setBusy(true);
    setError(null);
    const r = await updateProfile({ notify_demand: !on });
    setBusy(false);
    if (r.error) setError(r.error);
  };

  return (
    <section className="rounded-card bg-white p-4 shadow-soft">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal-text">
          <Icon name="bell" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Сообщать о новом спросе рядом</p>
          <p className="mt-0.5 text-sm text-muted">
            Когда гость включит радар в вашем посёлке и ваш объект ему почти подойдёт — пришлём уведомление{state === 'on' ? ' на телефон' : ''}.
          </p>
          {on && state !== 'on' && state !== 'demo' && (
            <Link href="/profile" className="mt-1 inline-block text-sm font-semibold text-teal-text underline underline-offset-4">
              Включите уведомления на телефоне, чтобы получать пуши
            </Link>
          )}
          {!configured && <p className="mt-1 text-xs text-muted">В демо-версии уведомления не приходят</p>}
          {error && <p className="mt-1 text-sm font-medium text-coral-text">{error}</p>}
        </div>
        <label className="relative inline-flex shrink-0 cursor-pointer items-center">
          <input type="checkbox" className="peer sr-only" checked={on} disabled={busy} onChange={() => void toggle()} aria-label="Сообщать о новом спросе рядом" />
          <span className="h-7 w-12 rounded-full bg-line transition peer-checked:bg-teal peer-disabled:opacity-50" />
          <span className="absolute left-1 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
        </label>
      </div>
    </section>
  );
}
