'use client';

import { PageTitle } from '@/components/PageTitle';
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatPrice, getHost, getLocalListing, getProperty } from '@solnce/api-client';
import { Icon } from './Icon';
import { PropertyPhoto } from './PropertyPhoto';
import { Kapi } from './kapi/Kapi';
import { PullIndicator, usePullRefresh } from './PullRefresh';
import { routes } from '@/lib/routes';
import { useAuth } from '@/lib/auth';
import { useApp } from '@/lib/store';
import { propertyOwner } from '@/lib/listings';
import { DELETE_WINDOW_MS, canDelete, parseChatId, timeLabel, unreadFor, useChats, type Chat } from '@/lib/chats';
import { AfterPause } from '@/components/AfterPause';
import { usePhoneGate } from '@/components/PhoneVerify';
import { initialsOf } from '@/lib/auth';

/** Имя хозяина объявления */
function hostNameOf(propertyId: string, fallback?: string): string {
  const local = getLocalListing(propertyId);
  if (local?.hostName) return local.hostName;
  const p = getProperty(propertyId);
  return (p && getHost(p.hostId)?.name) || fallback || 'Хозяин';
}


const initials = (name: string) => initialsOf(name);

/**
 * Сообщения: гость видит свои диалоги с хозяевами, хозяин — диалоги по своим объектам.
 * activeId — id диалога «объявление~гость».
 */
export function Messenger({ activeId, fromPropertyId = null }: { activeId: string | null; fromPropertyId?: string | null }) {
  const { profile, signedIn, loading } = useAuth();
  const { listings } = useApp();
  const { chats, ready, send, markSeen, deleteMessage, deleteChat, refresh } = useChats();
  // список диалогов: потянуть вниз — обновить
  const asidePull = usePullRefresh(refresh, () => window.scrollY <= 0);
  const router = useRouter();
  const me = profile?.id;

  /** Сторона текущего пользователя в диалоге (или null — чужой диалог) */
  const sideIn = useMemo(
    () => (propertyId: string, guestId: string, hostId?: string) => {
      if (!me) return null;
      if (guestId === me) return 'guest' as const;
      if (propertyOwner(listings, propertyId) === me || hostId === me) return 'host' as const;
      return null;
    },
    [me, listings],
  );

  const mine = useMemo(
    () =>
      Object.values(chats)
        .filter((c) => sideIn(c.propertyId, c.guestId, c.hostId))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [chats, sideIn],
  );

  const active = activeId ? parseChatId(activeId) : null;
  const activeSide = active ? sideIn(active.propertyId, active.guestId, chats[activeId!]?.hostId) : null;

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
        <aside ref={asidePull.ref} className={`${activeId ? 'hidden md:block' : 'block'} border-line md:border-r`}>
          <PullIndicator pull={asidePull.pull} loading={asidePull.loading} ready={asidePull.ready} />
          <PageTitle icon="chat" tone="teal" className="px-4 pb-2 pt-6 md:px-5 md:pt-5 md:!text-2xl">Сообщения</PageTitle>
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
                <ChatRow key={c.id} c={c} on={c.id === activeId} side={sideIn(c.propertyId, c.guestId, c.hostId)!} />
              ))}
            </ul>
          )}
        </aside>
        {active && activeSide ? (
          <ChatView
            key={activeId}
            meta={{ propertyId: active.propertyId, guestId: active.guestId, guestName: activeSide === 'guest' ? profile?.full_name || 'Гость' : chats[activeId!]?.guestName || 'Гость', hostName: chats[activeId!]?.hostName }}
            chat={chats[activeId!]}
            side={activeSide}
            fromPropertyId={fromPropertyId}
            onSend={(text) => send({ propertyId: active.propertyId, guestId: active.guestId, guestName: activeSide === 'guest' ? profile?.full_name || 'Гость' : chats[activeId!]?.guestName || 'Гость' }, activeSide, text)}
            onSeen={() => markSeen(activeId!, activeSide)}
            onRefresh={refresh}
            onDeleteMessage={(msgId) => deleteMessage(activeId!, msgId)}
            onDeleteChat={async () => {
              if (await deleteChat(activeId!)) router.push('/messages');
            }}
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
  const name = side === 'guest' ? hostNameOf(c.propertyId, c.hostName) : c.guestName;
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
  onRefresh,
  onDeleteMessage,
  onDeleteChat,
}: {
  meta: { propertyId: string; guestId: string; guestName: string; hostName?: string };
  chat?: Chat;
  side: 'guest' | 'host';
  fromPropertyId: string | null;
  onSend: (text: string) => void;
  onSeen: () => void;
  onRefresh: () => Promise<void>;
  onDeleteMessage: (msgId: string) => Promise<boolean>;
  onDeleteChat: () => Promise<void>;
}) {
  const property = getProperty(meta.propertyId);
  const { bookings, ready: appReady } = useApp();
  // Удалено ли объявление, знает бронь (переписка без брони стирается вместе с ним, миграция 051).
  // По витрине судить нельзя: скрытое объявление гость тоже не видит, но писать по нему можно.
  const booking = bookings.find((b) => b.propertyId === meta.propertyId && b.guestId === meta.guestId);
  const gone = !property && !!booking?.listingDeleted;
  // брони ещё грузятся — не показываем строку ввода, которая тут же пропадёт
  const undecided = !property && !appReady;
  const other = side === 'guest' ? hostNameOf(meta.propertyId, meta.hostName) : meta.guestName;
  const messages = chat?.messages ?? [];
  const [draft, setDraft] = useState('');
  const phone = usePhoneGate('Чтобы написать сообщение, подтвердите номер телефона.');
  const endRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // переписка: в самом начале потянуть вниз — обновить
  const pull = usePullRefresh(
    onRefresh,
    () => (listRef.current?.scrollTop ?? 0) <= 0,
    // и в конце переписки — тянуть вверх
    () => {
      const l = listRef.current;
      return !!l && l.scrollHeight - l.scrollTop - l.clientHeight <= 2;
    },
  );
  const bindList = pull.ref;
  const setList = useCallback(
    (node: HTMLDivElement | null) => {
      listRef.current = node;
      bindList(node);
    },
    [bindList],
  );

  // Телефон: страница под чатом не прокручивается — шапка с именем и строка ввода стоят на месте,
  // прокручивается только переписка. Высота — от шапки сайта до нижнего меню (или до клавиатуры).
  useLayoutEffect(() => {
    const el = sectionRef.current;
    if (!el || !window.matchMedia('(max-width: 767px)').matches) return;
    const html = document.documentElement;
    const prev = { h: html.style.overflow, b: document.body.style.overflow, o: html.style.overscrollBehavior };
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    const vv = window.visualViewport;
    const fit = () => {
      if (window.scrollY) window.scrollTo(0, 0);
      el.style.transform = '';
      const top = el.getBoundingClientRect().top;
      // видимая часть экрана (на iPhone клавиатура сдвигает её вниз — vv.offsetTop)
      const vTop = vv?.offsetTop ?? 0;
      const vBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
      // клавиатура увела экран ниже шапки чата — переносим шапку в верх видимой части
      const shift = Math.max(0, vTop - top);
      if (shift) el.style.transform = `translateY(${shift}px)`;
      const nav = document.querySelector('nav[aria-label="Навигация"]');
      const navTop = nav ? nav.getBoundingClientRect().top : Infinity;
      // нижнее меню учитываем, только если оно видно (под клавиатурой — нет)
      const end = navTop < vBottom ? navTop : vBottom;
      el.style.height = `${Math.max(200, Math.round(end - top - shift))}px`;
    };
    fit();
    vv?.addEventListener('resize', fit);
    vv?.addEventListener('scroll', fit);
    window.addEventListener('resize', fit);
    window.addEventListener('scroll', fit, { passive: true });
    return () => {
      vv?.removeEventListener('resize', fit);
      vv?.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit);
      window.removeEventListener('scroll', fit);
      el.style.transform = '';
      html.style.overflow = prev.h;
      document.body.style.overflow = prev.b;
      html.style.overscrollBehavior = prev.o;
      el.style.height = '';
    };
  }, []);
  // своё сообщение: нажал — появляется «Удалить» (первые 5 минут)
  const [picked, setPicked] = useState<string | null>(null);
  const [late, setLate] = useState(false);
  const [menu, setMenu] = useState<'closed' | 'open' | 'confirm'>('closed');
  const menuBox = useRef<HTMLDivElement>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!picked) return;
    const t = setInterval(() => tick((x) => x + 1), 15_000);
    return () => clearInterval(t);
  }, [picked]);
  useEffect(() => {
    if (menu === 'closed') return;
    const out = (e: PointerEvent) => !menuBox.current?.contains(e.target as Node) && setMenu('closed');
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu('closed');
    document.addEventListener('pointerdown', out);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', out);
      document.removeEventListener('keydown', esc);
    };
  }, [menu]);

  useEffect(() => {
    // прокручиваем только переписку (scrollIntoView двигал бы всю страницу — шапка и строка ввода «прыгали»)
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
    if (messages.length) onSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length]);

  const submit = () => {
    if (!draft.trim()) return;
    const text = draft;
    phone.guard(() => {
      onSend(text);
      setDraft('');
    });
  };

  return (
    <section ref={sectionRef} aria-label={`Чат: ${other}`} className="flex h-[calc(100dvh-172px-env(safe-area-inset-bottom))] flex-col overflow-hidden bg-cream md:h-auto md:min-h-0 md:bg-white">
      <header className="flex shrink-0 items-center gap-3 border-b border-line bg-white px-3 py-2 md:px-5 md:py-3">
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
          <p className="truncate text-xs text-muted">{property?.title ?? booking?.listingTitle ?? (gone ? 'Объявление удалено' : '')}</p>
        </div>
        <div ref={menuBox} className="relative shrink-0">
          <button
            type="button"
            aria-label="Действия с диалогом"
            aria-expanded={menu !== 'closed'}
            onClick={() => setMenu((m) => (m === 'closed' ? 'open' : 'closed'))}
            className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-cream"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="12" cy="5" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="12" cy="19" r="2" />
            </svg>
          </button>
          {menu !== 'closed' && (
            <div role="menu" className="absolute right-0 top-11 z-20 w-64 rounded-card bg-white p-2 shadow-[0_12px_32px_rgba(10,47,53,0.18)] ring-1 ring-line">
              {menu === 'open' ? (
                <button type="button" role="menuitem" onClick={() => setMenu('confirm')} className="flex w-full items-center gap-2 rounded-btn px-3 py-2.5 text-left text-sm font-semibold text-coral-text hover:bg-coral-soft">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                  </svg>
                  Удалить диалог
                </button>
              ) : (
                <div className="p-2">
                  <p className="text-sm font-semibold">Удалить диалог у себя?</p>
                  <p className="mt-1 text-xs leading-snug text-muted">У {side === 'guest' ? 'хозяина' : 'гостя'} переписка останется. Если {other} напишет снова, диалог появится с новыми сообщениями.</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => setMenu('closed')} className="h-9 flex-1 rounded-btn border border-line text-sm font-semibold hover:bg-cream">
                      Отмена
                    </button>
                    <button type="button" onClick={() => void onDeleteChat()} className="h-9 flex-1 rounded-btn bg-coral text-sm font-semibold text-white">
                      Удалить
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {property && (
        <Link href={routes.property(property.id)} className="mx-3 mt-2 flex shrink-0 items-center gap-2.5 rounded-2xl border border-line bg-white p-1.5 pr-3 shadow-sm transition hover:border-teal md:mx-6">
          <PropertyPhoto src={property.images?.[0]} tone={property.photos[0]} variant={2} className="h-10 w-12 shrink-0 rounded-lg" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold leading-tight">{property.title}</span>
            <span className="block truncate text-xs leading-tight text-muted">
              {property.city} · {formatPrice(property.pricePerNight)} / сутки
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-teal-text">
            Объявление <Icon name="chevron" size={14} />
          </span>
        </Link>
      )}

      {gone && (
        <p role="note" className="mx-3 mt-2 flex shrink-0 items-center gap-2 rounded-2xl bg-sand-soft px-3 py-2 text-sm md:mx-6">
          <Icon name="shield" size={16} />
          <span>
            {side === 'guest' ? 'Хозяин удалил объявление' : 'Объявление удалено'} — переписка сохранена только для чтения.
          </span>
        </p>
      )}

      <div ref={setList} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 md:px-6" aria-live="polite">
        <PullIndicator pull={pull.pull} loading={pull.loading} ready={pull.ready} side={pull.side} at="top" />
        {messages.length === 0 && (
          <p className="mt-6 text-center text-sm text-muted">{side === 'guest' ? `Задайте вопрос хозяину — ${other} ответит здесь.` : 'Сообщений пока нет.'}</p>
        )}
        {messages.map((m) => {
          const own = m.from === side;
          const deletable = own && canDelete(m.at) && !m.id.startsWith('tmp-') && !m.failed;
          const left = Math.max(1, Math.ceil((DELETE_WINDOW_MS - (Date.now() - new Date(m.at).getTime())) / 60_000));
          return (
            <div key={m.id} className={`flex flex-col ${own ? 'items-end' : 'items-start'}`}>
              <div
                onClick={own ? () => (setLate(false), setPicked((p) => (p === m.id ? null : m.id))) : undefined}
                className={`max-w-[80%] rounded-2xl px-3.5 py-1.5 ${own ? 'cursor-pointer rounded-br-md bg-bubble text-ink' : 'rounded-bl-md bg-white shadow-sm md:bg-cream'} ${picked === m.id ? 'ring-2 ring-coral/40 ring-offset-2 ring-offset-cream' : ''}`}
              >
                {/* обычный текст: React экранирует его, HTML из сообщения не выполняется */}
                {/* время — в конце строки текста, как в мессенджерах: пузырь не растёт в высоту */}
                <p className="whitespace-pre-line break-words leading-snug">
                  {m.text}
                  <span className={`float-right ml-2.5 mt-[5px] text-[11px] leading-none text-muted`}>{timeLabel(m.at)}</span>
                </p>
              </div>
              {m.failed && <span className="mt-1 text-xs font-semibold text-coral-text">Не отправлено — проверьте интернет и напишите ещё раз</span>}
              {picked === m.id &&
                (deletable ? (
                  <button
                    type="button"
                    onClick={async () => {
                      setPicked(null);
                      if (!(await onDeleteMessage(m.id))) setLate(true);
                    }}
                    className="mt-1.5 flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-coral-text shadow-sm ring-1 ring-line hover:bg-coral-soft"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                    </svg>
                    Удалить у всех · ещё {left} мин
                  </button>
                ) : (
                  <span className="mt-1.5 text-xs text-muted">Удалить можно только в первые 5 минут</span>
                ))}
            </div>
          );
        })}
        {late && <p className="text-center text-xs text-muted">Не получилось удалить — прошло больше 5 минут.</p>}
        <PullIndicator pull={pull.pull} loading={pull.loading} ready={pull.ready} side={pull.side} at="bottom" />
        <div ref={endRef} />
      </div>

      {!gone && !undecided && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="flex shrink-0 items-center gap-2 border-t border-line bg-white px-3 py-3 md:px-5"
        >
          <label className="flex-1">
            <span className="sr-only">Сообщение</span>
            <input value={draft} maxLength={2000} onChange={(e) => setDraft(e.target.value)} placeholder="Напишите сообщение…" className="h-11 w-full rounded-full border border-line bg-cream px-4 outline-none focus:border-teal" />
          </label>
          <button type="submit" aria-label="Отправить" className="btn-3d flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-coral text-white disabled:opacity-40" disabled={!draft.trim()}>
            <Icon name="send" size={20} />
          </button>
        </form>
      )}
      {phone.dialog}
    </section>
  );
}
