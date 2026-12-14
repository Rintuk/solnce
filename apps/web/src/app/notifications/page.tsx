'use client';

import { PageTitle } from '@/components/PageTitle';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Icon, type IconName } from '@/components/Icon';
import { Kapi } from '@/components/kapi/Kapi';
import { PushCard } from '@/components/PushCard';
import { DemandNotifyToggle } from '@/components/host/DemandNotifyToggle';
import { useAuth } from '@/lib/auth';
import { useChatUnread } from '@/lib/chats';
import { plural } from '@solnce/api-client';
import { useNotifications, type AppNotification, type NotificationKind } from '@/lib/notifications';
import { AfterPause } from '@/components/AfterPause';

const KIND: Record<NotificationKind, { icon: IconName; tone: string }> = {
  radar_new: { icon: 'radar', tone: 'bg-teal-soft text-teal-text' },
  radar_dates: { icon: 'calendar', tone: 'bg-teal-soft text-teal-text' },
  radar_price: { icon: 'radar', tone: 'bg-coral-soft text-coral-text' },
  message: { icon: 'chat', tone: 'bg-sand text-ink' },
  booking_new: { icon: 'suitcase', tone: 'bg-coral-soft text-coral-text' },
  booking_confirmed: { icon: 'check', tone: 'bg-teal-soft text-teal-text' },
  booking_cancelled: { icon: 'close', tone: 'bg-sand text-ink' },
  trip_reminder: { icon: 'suitcase', tone: 'bg-teal-soft text-teal-text' },
  moderation: { icon: 'shield', tone: 'bg-sand text-ink' },
  offer: { icon: 'gift', tone: 'bg-coral-soft text-coral-text' },
  demand: { icon: 'radar', tone: 'bg-teal-soft text-teal-text' },
  review: { icon: 'star', tone: 'bg-sand text-ink' },
  support: { icon: 'help', tone: 'bg-teal-soft text-teal-text' },
};

/** «5 мин назад», «вчера в 14:05», «12 дек» */
function when(iso: string): string {
  const d = new Date(iso);
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return 'только что';
  if (min < 60) return `${min} мин назад`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} ч назад`;
  const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  if (h < 48) return `вчера в ${time}`;
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

export default function NotificationsPage() {
  const router = useRouter();
  const { signedIn, loading, profile } = useAuth();
  const { items, ready, unread, markRead, markAllRead, remove } = useNotifications();
  const chatUnread = useChatUnread();
  const isGuest = profile?.role === 'guest';
  useEffect(() => {
    if (!loading && !signedIn) router.replace('/login?next=/notifications');
  }, [loading, signedIn, router]);

  if (loading || (signedIn && !ready)) return <div className="mx-auto mt-10 h-40 max-w-[760px] animate-pulse rounded-card bg-white/60" aria-label="Загружаем" />;
  if (!signedIn) return null;

  const open = (n: AppNotification) => {
    void markRead([n.id]);
    router.push(n.url || '/');
  };

  return (
    <div className="mx-auto max-w-[760px] px-4 py-6 md:px-8">
      <div className="flex items-end justify-between gap-3">
        <PageTitle icon="bell" tone="violet">Уведомления</PageTitle>
        {unread > 0 && (
          <button type="button" onClick={() => void markAllRead()} className="h-10 text-sm font-semibold text-teal-text underline-offset-4 hover:underline">
            Прочитать все
          </button>
        )}
      </div>

      <div className="mt-5">
        <PushCard compact />
      </div>

      {/* сообщения не дублируем по одному — одна строка, ведёт в чат; гаснет, когда всё прочитано */}
      {chatUnread > 0 && (
        <Link href="/messages" className="mt-5 flex items-center gap-3 rounded-card bg-white px-4 py-3.5 shadow-soft ring-1 ring-coral/30 transition hover:ring-coral/60">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-coral-soft text-coral-text">
            <Icon name="chat" size={19} />
            <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-coral ring-2 ring-white" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">
              {chatUnread} {plural(chatUnread, ['непрочитанное сообщение', 'непрочитанных сообщения', 'непрочитанных сообщений'])}
            </span>
            <span className="block text-sm text-muted">Ответы хозяев и гостей — в чате</span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-teal-text">
            Открыть чат
            <Icon name="chevron" size={16} />
          </span>
        </Link>
      )}

      {items.length === 0 && chatUnread > 0 ? null : items.length === 0 ? (
        <AfterPause ms={700}>
          <div className="mt-6 flex flex-col items-center rounded-card bg-white p-8 text-center shadow-soft">
            <Kapi pose="happy" height={130} className="h-[130px] w-auto" />
            <p className="mt-4 font-display text-2xl font-bold">Пока тихо</p>
            <p className="mt-2 max-w-sm text-muted">
              {isGuest
                ? 'Здесь появятся ответы хозяев, сообщения и находки радара. Включи радар на нужный поиск — я сообщу, когда появится подходящее жильё.'
                : 'Здесь появятся запросы на бронь, сообщения гостей и новости по объявлениям.'}
            </p>
            {isGuest && (
              <Link href="/radar" className="btn-3d mt-6 flex h-12 items-center gap-2 rounded-btn bg-coral px-6 font-semibold text-white">
                <Icon name="radar" size={20} />
                Радар
              </Link>
            )}
          </div>
        </AfterPause>
      ) : (
        <ul className="mt-5 divide-y divide-line overflow-hidden rounded-card bg-white shadow-soft">
          {items.map((n) => {
            const k = KIND[n.kind] ?? KIND.message;
            return (
              <li key={n.id} className={`group flex items-start gap-3 px-4 py-3.5 ${n.read_at ? '' : 'bg-teal-soft/40'}`}>
                <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${k.tone}`}>
                  <Icon name={k.icon} size={19} />
                </span>
                <button type="button" onClick={() => open(n)} className="min-w-0 flex-1 text-left">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={`truncate ${n.read_at ? 'font-medium' : 'font-bold'}`}>{n.title}</span>
                    <span className="shrink-0 text-xs text-muted">{when(n.created_at)}</span>
                  </span>
                  {n.body && <span className="mt-0.5 line-clamp-2 block text-sm text-ink/80">{n.body}</span>}
                </button>
                <button
                  type="button"
                  onClick={() => void remove(n.id)}
                  aria-label="Удалить уведомление"
                  className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted opacity-60 hover:bg-cream hover:opacity-100"
                >
                  <Icon name="close" size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <section aria-labelledby="notify-settings" className="mt-8 hidden space-y-3 [&:has(>:not(h2))]:block">
        <h2 id="notify-settings" className="text-xs font-bold uppercase tracking-[0.14em] text-muted">Настройки уведомлений</h2>
        <PushCard rest />
        <DemandNotifyToggle />
      </section>
    </div>
  );
}
