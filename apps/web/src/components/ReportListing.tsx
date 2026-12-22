'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { Kapi } from '@/components/kapi/Kapi';
import { demoUserKey, useAuth } from '@/lib/auth';
import { dbOn } from '@/lib/db';
import { REPORT_REASONS, reasonLabel, useReports, type ReportReason } from '@/lib/reports';
import { routes } from '@/lib/routes';

/** «Пожаловаться на объявление»: только для вошедших гостей, одна открытая жалоба на объявление */
export function ReportListing({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const { signedIn, profile } = useAuth();
  const { reports, ready, save } = useReports();
  const [open, setOpen] = useState(false);
  /** Шаг подтверждения перед отправкой */
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);

  // кто пожаловался: в боевой версии — id пользователя, в демо — почта/Telegram
  const me = profile ? (dbOn() ? profile.id : demoUserKey(profile)) : '';
  const already = ready && reports.some((r) => r.propertyId === propertyId && r.reporterKey === me && r.status === 'open');

  const start = () => {
    if (!signedIn) return router.push(`/login?why=report&next=${encodeURIComponent(routes.property(propertyId))}`);
    setOpen(true);
  };
  const send = () => {
    if (!reason || !profile || already) return;
    save([
      {
        id: `r-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
        propertyId,
        reason,
        text: text.trim().slice(0, 500),
        reporterKey: me,
        reporterName: profile.full_name || me,
        createdAt: new Date().toISOString(),
        status: 'open',
      },
      ...reports,
    ]);
    setSent(true);
    setOpen(false);
    setConfirm(false);
  };
  const cancel = () => {
    setOpen(false);
    setConfirm(false);
    setReason(null);
    setText('');
  };

  if (sent || already) {
    return (
      <div className="flex items-center gap-3 rounded-card bg-white p-4 shadow-soft">
        <Kapi pose="happy" height={64} className="h-16 w-auto shrink-0" />
        <p className="text-sm">
          <span className="block font-semibold">Жалоба отправлена</span>
          Спасибо! Модератор проверит объявление. Хозяин не узнает, кто пожаловался.
        </p>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="rounded-card border border-coral/30 bg-coral-soft/60 p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-coral-text shadow-sm">
            <Icon name="shield" size={20} />
          </span>
          <div className="min-w-0 pt-0.5">
            <p className="text-[15px] font-semibold leading-snug">Что-то не так с объявлением?</p>
            <p className="mt-1 text-pretty text-[13px] leading-snug text-ink/75">Обман, чужие фото, неверное место — сообщите модератору.</p>
          </div>
        </div>
        <button type="button" onClick={start} className="btn-3d-light mt-3.5 h-11 w-full rounded-btn border border-coral/40 px-4 text-sm font-semibold text-coral-text">
          Пожаловаться
        </button>
      </div>
    );
  }

  if (confirm && reason) {
    return (
      <section aria-labelledby="report-confirm" className="rounded-card border border-coral/30 bg-white p-5 shadow-soft">
        <h2 id="report-confirm" className="font-display text-xl font-bold">
          Отправить жалобу?
        </h2>
        <dl className="mt-3 space-y-2 rounded-btn bg-cream p-3 text-sm">
          <div>
            <dt className="text-muted">Причина</dt>
            <dd className="font-semibold">{reasonLabel(reason)}</dd>
          </div>
          {text.trim() && (
            <div>
              <dt className="text-muted">Подробности</dt>
              <dd className="whitespace-pre-line">{text.trim()}</dd>
            </div>
          )}
        </dl>
        <p className="mt-3 text-sm text-muted">Модератор проверит объявление и при нарушении снимет его с публикации. Хозяин не узнает, кто пожаловался.</p>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={send} className="btn-3d-danger h-12 flex-1 rounded-btn bg-coral-text font-semibold text-white">
            Да, отправить
          </button>
          <button type="button" onClick={() => setConfirm(false)} className="btn-3d-light h-12 rounded-btn border border-line px-4 font-semibold">
            Изменить
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="report-title" className="rounded-card border border-coral/30 bg-white p-5 shadow-soft">
      <h2 id="report-title" className="font-display text-xl font-bold">
        Что не так с объявлением?
      </h2>
      <p className="mt-1 text-sm text-muted">Жалобу увидит только модератор. Хозяин не узнает, кто пожаловался.</p>
      <div role="radiogroup" aria-label="Причина" className="mt-3 grid gap-2 sm:grid-cols-2">
        {REPORT_REASONS.map((r) => (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={reason === r.id}
            onClick={() => setReason(r.id)}
            className={`flex min-h-12 items-center gap-2 rounded-btn border-2 px-3 py-2 text-left text-sm font-semibold transition ${reason === r.id ? 'border-teal bg-teal-soft' : 'border-line bg-white hover:border-muted'}`}
          >
            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${reason === r.id ? 'bg-teal text-white' : 'border border-line'}`}>{reason === r.id && <Icon name="check" size={12} />}</span>
            {r.label}
          </button>
        ))}
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={500}
        rows={3}
        placeholder={reason === 'other' ? 'Опишите, что не так (обязательно)' : 'Расскажите подробнее (необязательно)'}
        aria-label="Подробности"
        className="mt-3 w-full rounded-btn border border-line bg-white px-4 py-3 text-sm outline-none focus:border-teal"
      />
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={!reason || (reason === 'other' && text.trim().length < 5)} onClick={() => setConfirm(true)} className="btn-3d h-12 flex-1 rounded-btn bg-coral font-semibold text-white disabled:opacity-50">
          Дальше
        </button>
        <button type="button" onClick={cancel} className="btn-3d-light h-12 rounded-btn border border-line px-4 font-semibold">
          Отмена
        </button>
      </div>
    </section>
  );
}
