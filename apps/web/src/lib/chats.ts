'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Переписка гостя с хозяином по объявлению. Один диалог = объявление + гость.
 * Демо: хранится в этом браузере — гость пишет, хозяин видит у себя в «Чате».
 * После Supabase — таблицы chats/messages с доступом только участникам.
 */
export interface ChatMessage {
  id: string;
  from: 'guest' | 'host';
  text: string;
  at: string;
}

export interface Chat {
  id: string;
  propertyId: string;
  guestId: string;
  guestName: string;
  messages: ChatMessage[];
  updatedAt: string;
  /** Когда участник последний раз открывал диалог — для счётчика непрочитанных */
  seen?: { guest?: string; host?: string };
}

const KEY = 'solnce-chats-v1';
const SEP = '~';

/** id диалога: объявление ~ гость */
export const chatId = (propertyId: string, guestId: string) => `${propertyId}${SEP}${guestId}`;

export function parseChatId(id: string): { propertyId: string; guestId: string } | null {
  const i = id.lastIndexOf(SEP);
  if (i <= 0 || i === id.length - 1) return null;
  return { propertyId: id.slice(0, i), guestId: id.slice(i + 1) };
}

function read(): Record<string, Chat> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? (v as Record<string, Chat>) : {};
  } catch {
    return {};
  }
}

function write(v: Record<string, Chat>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* хранилище недоступно */
  }
}

export function useChats() {
  const [chats, setChats] = useState<Record<string, Chat>>({});
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setChats(read());
    setReady(true);
    const on = (e: StorageEvent) => e.key === KEY && setChats(read());
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);

  /** Отправить сообщение (диалог создаётся при первом сообщении) */
  const send = useCallback((meta: { propertyId: string; guestId: string; guestName: string }, from: ChatMessage['from'], text: string) => {
    const t = text.trim().slice(0, 2000);
    if (!t) return;
    const all = read();
    const id = chatId(meta.propertyId, meta.guestId);
    const now = new Date().toISOString();
    const prev = all[id] ?? { id, ...meta, messages: [], updatedAt: now };
    all[id] = {
      ...prev,
      guestName: from === 'guest' ? meta.guestName : prev.guestName,
      messages: [...prev.messages, { id: `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, from, text: t, at: now }],
      updatedAt: now,
      seen: { ...prev.seen, [from]: now },
    };
    write(all);
    setChats(all);
  }, []);

  /** Отметить диалог прочитанным для стороны */
  const markSeen = useCallback((id: string, side: ChatMessage['from']) => {
    const all = read();
    if (!all[id]) return;
    all[id] = { ...all[id], seen: { ...all[id].seen, [side]: new Date().toISOString() } };
    write(all);
    setChats(all);
  }, []);

  return { chats, ready, send, markSeen };
}

/** Сколько непрочитанных сообщений для стороны */
export function unreadFor(c: Chat, side: ChatMessage['from']): number {
  const seen = c.seen?.[side] ?? '';
  return c.messages.filter((m) => m.from !== side && m.at > seen).length;
}

export const timeLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
};
