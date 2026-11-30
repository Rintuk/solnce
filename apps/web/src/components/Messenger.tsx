'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Message } from '@solnce/types';
import { conversations, formatPrice, getConversation, getProperty } from '@solnce/api-client';
import { Icon } from './Icon';
import { PropertyPhoto } from './PropertyPhoto';
import { routes } from '@/lib/routes';

export function Messenger({ activeId, fromPropertyId = null }: { activeId: string | null; fromPropertyId?: string | null }) {
  return (
    <div className="mx-auto max-w-[1200px] px-0 md:px-8 md:py-6">
      <div className="grid overflow-hidden md:h-[calc(100vh-130px)] md:grid-cols-[340px_minmax(0,1fr)] md:rounded-card md:bg-white md:shadow-soft">
        <aside className={`${activeId ? 'hidden md:block' : 'block'} border-line md:border-r`}>
          <h1 className="px-4 pb-2 pt-6 font-display text-3xl font-bold md:px-5 md:pt-5 md:text-2xl">Сообщения</h1>
          <ul>
            {conversations.map((c) => {
              const last = c.messages[c.messages.length - 1];
              const on = c.id === activeId;
              return (
                <li key={c.id}>
                  <Link href={routes.chat(c.id)} aria-current={on ? 'page' : undefined} className={`flex items-center gap-3 px-4 py-3 md:px-5 ${on ? 'bg-teal-soft' : 'hover:bg-cream'}`}>
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sand font-display text-lg font-bold">{c.withInitials}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between gap-2">
                        <span className="font-semibold">{c.withName}</span>
                        <span className="text-xs text-muted">{last.time}</span>
                      </span>
                      <span className="block truncate text-xs text-muted">{c.bookingLabel}</span>
                      <span className="block truncate text-sm">{last.translation ?? last.text}</span>
                    </span>
                    {c.unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-coral px-1.5 text-xs font-bold text-white">{c.unread}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>
        {activeId ? <ChatView key={activeId} id={activeId} fromPropertyId={fromPropertyId} /> : (
          <div className="hidden items-center justify-center p-10 text-center text-muted md:flex">Выберите диалог слева</div>
        )}
      </div>
    </div>
  );
}

function ChatView({ id, fromPropertyId }: { id: string; fromPropertyId: string | null }) {
  const conv = getConversation(id)!;
  const property = getProperty(conv.propertyId);
  const [messages, setMessages] = useState<Message[]>(conv.messages);
  const [showOriginal, setShowOriginal] = useState<Record<string, boolean>>({});
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const send = (text: string) => {
    const t = text.trim();
    if (!t) return;
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setMessages((m) => [...m, { id: `local-${Date.now()}`, from: 'me', text: t, time }]);
    setDraft('');
  };

  return (
    <section aria-label={`Чат с ${conv.withName}`} className="flex h-[calc(100vh-130px)] flex-col bg-cream md:h-auto md:min-h-0 md:bg-white">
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
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand font-display font-bold">{conv.withInitials}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">Чат с хозяином · {conv.withName}</p>
          <p className="truncate text-xs text-muted">{conv.bookingLabel}</p>
        </div>
        <button
          type="button"
          aria-pressed={autoTranslate}
          onClick={() => setAutoTranslate((v) => !v)}
          className={`flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${autoTranslate ? 'bg-teal-soft text-teal-text' : 'border border-line'}`}
        >
          <Icon name="translate" size={16} />
          <span className="hidden sm:inline">{autoTranslate ? 'Перевод на русский' : 'Без перевода'}</span>
        </button>
      </header>

      {property && (
        <Link
          href={routes.property(property.id)}
          className="mx-3 mt-3 flex items-center gap-3 rounded-card border border-line bg-white p-2 pr-3 shadow-sm transition hover:border-teal md:mx-6"
        >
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
          <p className="mt-6 text-center text-sm text-muted">
            Задайте вопрос хозяину — {conv.withName} обычно отвечает в течение часа.
          </p>
        )}
        {messages.map((m) => {
          const mine = m.from === 'me';
          const translated = autoTranslate && m.translation && !showOriginal[m.id];
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${mine ? 'rounded-br-md bg-coral text-white' : 'rounded-bl-md bg-white shadow-sm md:bg-cream'}`}>
                {m.attachment ? (
                  <span className="flex items-center gap-2 font-semibold">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-coral-soft text-coral-text">
                      <Icon name="file" size={20} />
                    </span>
                    {m.attachment.name}
                  </span>
                ) : (
                  <p className="whitespace-pre-line">{translated ? m.translation : m.text}</p>
                )}
                <span className={`mt-1 flex items-center justify-end gap-2 text-[11px] ${mine ? 'text-white/85' : 'text-muted'}`}>
                  {m.translation && autoTranslate && (
                    <button type="button" onClick={() => setShowOriginal((s) => ({ ...s, [m.id]: !s[m.id] }))} className="underline underline-offset-2">
                      {showOriginal[m.id] ? 'Показать перевод' : 'Оригинал'}
                    </button>
                  )}
                  {m.time}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
        className="flex items-center gap-2 border-t border-line bg-white px-3 py-3 md:px-5"
      >
        <button type="button" aria-label="Прикрепить файл, фото или геопозицию" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-cream">
          <Icon name="clip" />
        </button>
        <label className="flex-1">
          <span className="sr-only">Сообщение</span>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Напишите сообщение…" className="h-11 w-full rounded-full border border-line bg-cream px-4 outline-none focus:border-teal" />
        </label>
        <button type="submit" aria-label="Отправить" className="btn-3d flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-coral text-white disabled:opacity-40" disabled={!draft.trim()}>
          <Icon name="send" size={20} />
        </button>
      </form>
    </section>
  );
}
