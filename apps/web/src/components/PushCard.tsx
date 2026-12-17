'use client';

import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { usePush } from '@/lib/push';

/**
 * Включить уведомления на этом устройстве (пуши). Работают в установленном приложении:
 * на Android и компьютере — сразу, на iPhone — только после «На экран „Домой“» (iOS 16.4+).
 */
/** informal — на «ты», для гостевых страниц с голосом Капи (Радар) */
export function PushCard({ compact = false, rest = false, informal = false }: { compact?: boolean; rest?: boolean; informal?: boolean }) {
  const { state, busy, error, enable, disable } = usePush();
  // rest — только то, что компактная карточка вверху не показывает (включены / недоступны): для настроек внизу страницы
  if (rest && !['unsupported', 'demo', 'on'].includes(state)) return null;
  if (state === 'unsupported') {
    return compact ? null : (
      <Box tone="muted" title="Уведомления недоступны" text="Этот браузер не умеет присылать уведомления. Откройте сайт в Chrome, Safari или установите приложение." />
    );
  }
  if (state === 'demo') return compact ? null : <Box tone="muted" title="Уведомления" text="В демо-версии уведомления не приходят." />;
  if (state === 'ios-install') {
    return (
      <Box
        tone="sand"
        title="Чтобы получать уведомления на iPhone"
        text={informal ? 'Установи приложение: в Safari нажми «Поделиться» → «На экран „Домой“», открой его со значка и включи уведомления здесь.' : 'Установите приложение: в Safari нажмите «Поделиться» → «На экран „Домой“», откройте его со значка и включите уведомления здесь.'}
      >
        <Link href="/profile" className="mt-3 inline-flex text-sm font-semibold text-teal-text underline underline-offset-4">
          Как установить
        </Link>
      </Box>
    );
  }
  if (state === 'denied') {
    return <Box tone="sand" title="Уведомления запрещены" text={informal ? 'Разреши их в настройках телефона или браузера для Uplace, затем обнови страницу.' : 'Разрешите их в настройках телефона или браузера для Uplace, затем обновите страницу.'} />;
  }
  if (state === 'on') {
    return compact ? null : (
      <Box tone="teal" title="Уведомления включены" text="Пришлём, когда сработает радар, придёт сообщение или ответ по брони.">
        <button type="button" disabled={busy} onClick={() => void disable()} className="mt-3 h-10 rounded-full border border-line bg-white px-4 text-sm font-semibold hover:border-ink disabled:opacity-50">
          Выключить на этом устройстве
        </button>
      </Box>
    );
  }
  return (
    <Box tone="sand" title={informal ? 'Включи уведомления' : 'Включите уведомления'} text={`Радар сообщит о подходящем жилье сразу — пока его не забронировали другие. И не ${informal ? 'пропусти' : 'пропустите'} ответ хозяина.`}>
      <button type="button" disabled={busy} onClick={() => void enable()} className="btn-3d mt-3 flex h-11 items-center gap-2 rounded-full bg-coral px-5 text-sm font-semibold text-white disabled:opacity-50">
        <Icon name="bell" size={18} />
        {busy ? 'Включаем…' : 'Включить уведомления'}
      </button>
      {error && <p className="mt-2 text-sm font-medium text-coral-text">{error}</p>}
    </Box>
  );
}

function Box({ tone, title, text, children }: { tone: 'sand' | 'teal' | 'muted'; title: string; text: string; children?: React.ReactNode }) {
  const bg = tone === 'teal' ? 'bg-teal-soft' : tone === 'sand' ? 'bg-sand-soft' : 'bg-white';
  return (
    <section className={`rounded-card ${bg} p-5 shadow-soft`}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-teal-text">
          <Icon name="bell" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-ink/80">{text}</p>
          {children}
        </div>
      </div>
    </section>
  );
}
