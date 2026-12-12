'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatPrice, getHost, getLocalListing, getProperty } from '@solnce/api-client';
import { Icon } from './Icon';
import { PropertyPhoto } from './PropertyPhoto';
import { Kapi } from './kapi/Kapi';
import { routes } from '@/lib/routes';
import { useAuth } from '@/lib/auth';
import { useApp } from '@/lib/store';
import { propertyOwner } from '@/lib/listings';
import { parseChatId, timeLabel, unreadFor, useChats, type Chat } from '@/lib/chats';
import { AfterPause } from '@/components/AfterPause';

/** Имя хозяина объявления */
function hostNameOf(propertyId: string): string {
  const local = getLocalListing(propertyId);
  if (local?.hostName) return local.hostName;
  const p = getProperty(propertyId);
  return (p && getHost(p.hostId)?.name) || 'Хозяин';
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

/**
 * Сообщения: гость видит свои диалоги с хозяевами, хозяин — диалоги по своим объектам.
 * activeId — id диалога «объявление~гость».
 */
export function Messenger({ activeId, fromPropertyId = null }: { activeId: string | null; fromPropertyId?: string | null }) {
  const { profile, signedIn, loading } = useAuth();
  const { listings } = useApp();
  const { chats, ready, send, markSeen } = useChats();
  const me = profile?.id;

  /** Сторона текущего пользователя в диалоге (или null — чужой диалог) */
  const sideIn = useMemo(
    () => (propertyId: string, guestId: string) => {
      if (!me) return null;
      if (guestId === me) return 'guest' as const;
      if (propertyOwner(listings, propertyId) === me) return 'host' as const;
      return null;
    },
    [me, listings],
  );

  const mine = useMemo(
    () =>
      Object.values(chats)
        .filter((c) => sideIn(c.propertyId, c.guestId))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [chats, sideIn],
  );

  const active = activeId ? parseChatId(activeId) : null;
  const activeSide = active ? sideIn(active.propertyId, active.guestId) : null;

  if (loading || !ready) return <div className="mx-auto mt-10 h-40 max-w-[760px] animate-pulse rounded-card bg-white/60" aria-label="Загружаем" />;

  if (!signedIn) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14 text-center">
        <Kapi pose="chat-coffee" height={150} />
        <h1 className="mt-4 font-display text-3xl font-bold">Сообщения</h1>
        <p className="mt-2 text-muted">Войди, чтобы переписываться с хозяевами и гостями.</p>
        <Link href="/login?next=/messages" className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
          Войти или зарегистрироваться
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-0 md:px-8 md:py-6">
      <div className="grid grid-cols-[minmax(0,1fr)] overflow-hidden md:h-[calc(100vh-130px)] md:grid-cols-[340px_minmax(0,1fr)] md:rounded-card md:bg-white md:shadow-soft">
        <aside className={`${activeId ? 'hidden md:block' : 'block'} border-line md:border-r`}>
          <h1 className="px-4 pb-2 pt-6 font-display text-3xl font-bold md:px-5 md:pt-5 md:text-2xl">Сообщения</h1>
          {mine.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-10 text-center">
              <Kapi pose="chat-coffee" height={110} />
              <p className="mt-3 font-semibold">Пока нет переписки</p>
              <p className="mt-1 text-sm text-muted">
                {profile?.role === 'host' ? 'Когда гость напишет по вашему объявлению, диалог появится здесь.' : 'Нажми «Задать вопрос хозяину» на странице объявления.'}
              </p>
            </div>
          ) : (
            <ul>
              {mine.map((c) => (
                <ChatRow key={c.id} c={c} on={c.id === activeId} side={sideIn(c.propertyId, c.guestId)!} />
              ))}
            </ul>
          )}
        </aside>
        {active && activeSide ? (
          <ChatView
            key={activeId}
            meta={{ propertyId: active.propertyId, guestId: active.guestId, guestName: activeSide === 'guest' ? profile?.full_name || 'Гость' : chats[activeId!]?.guestName || 'Гость' }}
            chat={chats[activeId!]}
            side={activeSide}
            fromPropertyId={fromPropertyId}
            onSend={(text) => send({ propertyId: active.propertyId, guestId: active.guestId, guestName: activeSide === 'guest' ? profile?.full_name || 'Гость' : chats[activeId!]?.guestName || 'Гость' }, activeSide, text)}
            onSeen={() => markSeen(activeId!, activeSide)}
          />
        ) : activeId ? (
          <AfterPause>
            <div className="flex items-center justify-center p-10 text-center text-muted">Диалог не найден или недоступен</div>
          </AfterPause>
        ) : (
          <div className="hidden items-center justify-center p-10 text-center text-muted md:flex">Выберите диалог слева</div>
        )}
      </div>
    </div>
  );
}

function ChatRow({ c, on, side }: { c: Chat; on: boolean; side: 'guest' | 'host' }) {
  const p = getProperty(c.propertyId);
  const name = side === 'guest' ? hostNameOf(c.propertyId) : c.guestName;
  const last = c.messages[c.messages.length - 1];
  const unread = unreadFor(c, side);
  return (
    <li>
      <Link href={routes.chat(c.id)} aria-current={on ? 'page' : undefined} className={`flex items-center gap-3 px-4 py-3 md:px-5 ${on ? 'bg-teal-soft' : 'hover:bg-cream'}`}>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sand font-display text-lg font-bold">{initials(name)}</span>
        <span className="min-w-0 flex-1">
          <span className="flex justify-between gap-2">
            <span className="truncate font-semibold">{name}</span>
            {last && <span className="shrink-0 text-xs text-muted">{timeLabel(last.at)}</span>}
          </span>
          <span className="block truncate text-xs text-muted">{p?.title ?? 'Объявление снято'}</span>
          {last && <span className="block truncate text-sm">{last.text}</span>}
        </span>
        {unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-coral px-1.5 text-xs font-bold text-white">{unread}</span>}
      </Link>
    </li>
  );
}

function ChatView({
  meta,
  chat,
  side,
  fromPropertyId,
  onSend,
  onSeen,
}: {
  meta: { propertyId: string; guestId: string; guestName: string };
  chat?: Chat;
  side: 'guest' | 'host';
  fromPropertyId: string | null;
  onSend: (text: string) => void;
  onSeen: () => void;
}) {
  const property = getProperty(meta.propertyId);
  const other = side === 'guest' ? hostNameOf(meta.propertyId) : meta.guestName;
  const messages = chat?.messages ?? [];
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
    if (messages.length) onSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length]);

  const submit = () => {
    if (!draft.trim()) return;
    onSend(draft);
    setDraft('');
  };

  return (
    <section aria-label={`Чат: ${other}`} className="flex h-[calc(100dvh-172px-env(safe-area-inset-bottom))] flex-col bg-cream md:h-auto md:min-h-0 md:bg-white">
      <header className="flex items-center gap-3 border-b border-line bg-white px-3 py-2 md:px-5 md:py-3">
        {fromPropertyId ? (
          <Link href={routes.property(fromPropertyId)} aria-label="Назад к объявлению" className="flex h-11 shrink-0 items-center gap-1 rounded-full pr-3 text-sm font-semibold hover:bg-cream">
            <Icon name="back" />
            <span className="hidden sm:inline">К объявлению</span>
          </Link>
        ) : (
          <Link href="/messages" aria-label="К списку диалогов" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream md:hidden">
            <Icon name="back" />
          </Link>
        )}
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand font-display font-bold">{initials(other)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{side === 'guest' ? `Чат с хозяином · ${other}` : `Гость · ${other}`}</p>
          <p className="truncate text-xs text-muted">{property?.title}</p>
        </div>
      </header>

      {property && (
        <Link href={routes.property(property.id)} className="mx-3 mt-3 flex items-center gap-3 rounded-card border border-line bg-white p-2 pr-3 shadow-sm transition hover:border-teal md:mx-6">
          <PropertyPhoto src={property.images?.[0]} tone={property.photos[0]} variant={2} className="h-14 w-16 shrink-0 rounded-xl" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display font-semibold">{property.title}</span>
            <span className="block truncate text-xs text-muted">
              {property.city} · {formatPrice(property.pricePerNight)} / ночь
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-teal-text">
            Объявление <Icon name="chevron" size={16} />
          </span>
        </Link>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 md:px-6" aria-live="polite">
        {messages.length === 0 && (
          <p className="mt-6 text-center text-sm text-muted">{side === 'guest' ? `Задайте вопрос хозяину — ${other} ответит здесь.` : 'Сообщений пока нет.'}</p>
        )}
        {messages.map((m) => {
          const own = m.from === side;
          return (
            <div key={m.id} className={`flex ${own ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${own ? 'rounded-br-md bg-coral text-white' : 'rounded-bl-md bg-white shadow-sm md:bg-cream'}`}>
                {/* обычный текст: React экранирует его, HTML из сообщения не выполняется */}
                <p className="whitespace-pre-line break-words">{m.text}</p>
                <span className={`mt-1 block text-right text-[11px] ${own ? 'text-white/85' : 'text-muted'}`}>{timeLabel(m.at)}</span>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex items-center gap-2 border-t border-line bg-white px-3 py-3 md:px-5"
      >
        <label className="flex-1">
          <span className="sr-only">Сообщение</span>
          <input value={draft} maxLength={2000} onChange={(e) => setDraft(e.target.value)} placeholder="Напишите сообщение…" className="h-11 w-full rounded-full border border-line bg-cream px-4 outline-none focus:border-teal" />
        </label>
        <button type="submit" aria-label="Отправить" className="btn-3d flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-coral text-white disabled:opacity-40" disabled={!draft.trim()}>
          <Icon name="send" size={20} />
        </button>
      </form>
    </section>
  );
}
