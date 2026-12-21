'use client';

import { useCallback, useEffect, useState } from 'react';
import { dbOn, fetchNames, sb } from './db';
import { useAuth } from './auth';
import { clearChatNotifications } from './notifications';
import { track } from './track';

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
  /** Не ушло (нет связи или ошибка базы) — показываем «Не отправлено» */
  failed?: boolean;
}

export interface Chat {
  id: string;
  propertyId: string;
  guestId: string;
  guestName: string;
  /** Хозяин диалога из базы — нужен, когда объявление уже удалено (переписка остаётся, миграция 051) */
  hostId?: string;
  hostName?: string;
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

const READ_EVENT = 'solnce-chat-read';

/**
 * Сколько непрочитанных сообщений во всех диалогах — для значка у «Чата».
 * Боевая версия: одна лёгкая функция в базе (миграция 033); демо — по переписке в этом браузере.
 */
export function useChatUnread(): number {
  const db = dbOn();
  const { profile } = useAuth();
  const me = profile?.id ?? null;
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!me) {
      setN(0);
      return;
    }
    let alive = true;
    const c = db ? sb() : null;
    const count = () => {
      if (c) {
        void c.rpc('chat_unread_count').then(({ data, error }) => alive && !error && setN(typeof data === 'number' ? data : 0));
        return;
      }
      const all = Object.values(read());
      setN(all.reduce((sum, ch) => sum + unreadFor(ch, ch.guestId === me ? 'guest' : 'host'), 0));
    };
    count();
    window.addEventListener(READ_EVENT, count);
    const onStore = (e: StorageEvent) => e.key === KEY && count();
    window.addEventListener('storage', onStore);
    const ch = c
      ?.channel(`unread-${me}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, count)
      .subscribe();
    return () => {
      alive = false;
      window.removeEventListener(READ_EVENT, count);
      window.removeEventListener('storage', onStore);
      if (c && ch) void c.removeChannel(ch);
    };
  }, [db, me]);
  return n;
}

/* ---------- Боевая версия: сообщения в базе, «прочитано» — в этом браузере ---------- */
const SEEN_KEY = 'solnce-chat-seen-v1';
const readSeen = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}');
  } catch {
    return {};
  }
};

async function loadDbChats(me: string): Promise<Record<string, Chat>> {
  const c = sb();
  if (!c) return {};
  const { data, error } = await c.from('messages').select('id, listing_id, guest_id, host_id, sender_id, body, created_at').order('created_at').limit(5000);
  if (error) console.warn('[db] messages:', error.message);
  const all = (data ?? []) as { id: string; listing_id: string; guest_id: string; host_id: string; sender_id: string; body: string; created_at: string }[];
  // удалённые у себя диалоги (миграция 032): показываем только сообщения после удаления
  const hid = await c.from('chat_hidden').select('listing_id, guest_id, hidden_at');
  const hiddenAt: Record<string, string> = {};
  for (const h of (hid.data ?? []) as { listing_id: string; guest_id: string; hidden_at: string }[]) hiddenAt[chatId(h.listing_id, h.guest_id)] = h.hidden_at;
  const rows = all.filter((r) => {
    const h = hiddenAt[chatId(r.listing_id, r.guest_id)];
    return !h || new Date(r.created_at) > new Date(h);
  });
  const names = await fetchNames(rows.flatMap((r) => [r.guest_id, r.host_id]));
  // «прочитано»: из базы (миграция 033), а если её нет — из этого браузера; берём более позднее
  const seen = readSeen();
  const reads = await c.from('chat_reads').select('listing_id, guest_id, read_at');
  for (const r of (reads.data ?? []) as { listing_id: string; guest_id: string; read_at: string }[]) {
    const id = chatId(r.listing_id, r.guest_id);
    if (!seen[id] || seen[id] < r.read_at) seen[id] = r.read_at;
  }
  const out: Record<string, Chat> = {};
  for (const r of rows) {
    const id = chatId(r.listing_id, r.guest_id);
    const ch = (out[id] ??= { id, propertyId: r.listing_id, guestId: r.guest_id, guestName: names[r.guest_id] || 'Гость', hostId: r.host_id || undefined, hostName: names[r.host_id] || undefined, messages: [], updatedAt: r.created_at });
    ch.messages.push({ id: r.id, from: r.sender_id === r.guest_id ? 'guest' : 'host', text: r.body, at: r.created_at });
    ch.updatedAt = r.created_at;
  }
  for (const ch of Object.values(out)) {
    const side = ch.guestId === me ? 'guest' : 'host';
    ch.seen = { [side]: seen[ch.id] ?? '' };
  }
  return out;
}

export function useChats() {
  const db = dbOn();
  const { profile } = useAuth();
  const me = profile?.id ?? null;
  const [chats, setChats] = useState<Record<string, Chat>>({});
  const [ready, setReady] = useState(false);

  // боевая версия: загрузка и новые сообщения в реальном времени
  useEffect(() => {
    if (!db) return;
    const c = sb();
    if (!c || !me) {
      setChats({});
      setReady(true);
      return;
    }
    let alive = true;
    const load = () => void loadDbChats(me).then((v) => alive && (setChats(v), setReady(true)));
    load();
    const ch = c
      .channel(`messages-${me}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, load)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, load)
      .subscribe();
    return () => {
      alive = false;
      void c.removeChannel(ch);
    };
  }, [db, me]);

  useEffect(() => {
    if (db) return;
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
    if (from === 'guest') track('chat_start', { listingId: meta.propertyId });
    if (db) {
      const c = sb();
      const id = chatId(meta.propertyId, meta.guestId);
      const now = new Date().toISOString();
      // сразу показываем своё сообщение; база проверит, что пишет участник диалога
      const tmp = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setChats((all) => {
        const prev = all[id] ?? { id, ...meta, messages: [], updatedAt: now };
        return { ...all, [id]: { ...prev, messages: [...prev.messages, { id: tmp, from, text: t, at: now }], updatedAt: now } };
      });
      void (c
        ? c.from('messages').insert({ listing_id: meta.propertyId, guest_id: meta.guestId, body: t })
        : Promise.resolve({ error: { message: 'нет связи с базой' } })
      ).then(({ error }) => {
        if (!error) return;
        console.warn('[db] сообщение:', error.message);
        setChats((all) => (all[id] ? { ...all, [id]: { ...all[id], messages: all[id].messages.map((m) => (m.id === tmp ? { ...m, failed: true } : m)) } } : all));
      });
      return;
    }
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
  }, [db]);

  /** Отметить диалог прочитанным для стороны */
  const markSeen = useCallback((id: string, side: ChatMessage['from']) => {
    if (db) {
      const now = new Date().toISOString();
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify({ ...readSeen(), [id]: now }));
      } catch {
        /* игнорируем */
      }
      setChats((all) => (all[id] ? { ...all, [id]: { ...all[id], seen: { ...all[id].seen, [side]: now } } } : all));
      void clearChatNotifications(id);
      const p = parseChatId(id);
      if (p) void sb()?.from('chat_reads').upsert({ listing_id: p.propertyId, guest_id: p.guestId, read_at: now }).then(() => window.dispatchEvent(new Event(READ_EVENT)));
      return;
    }
    const all = read();
    if (!all[id]) return;
    all[id] = { ...all[id], seen: { ...all[id].seen, [side]: new Date().toISOString() } };
    write(all);
    setChats(all);
    window.dispatchEvent(new Event(READ_EVENT));
  }, [db]);

  /** Удалить своё сообщение — только в первые 5 минут; true — удалено */
  const deleteMessage = useCallback(
    async (id: string, msgId: string): Promise<boolean> => {
      const drop = (all: Record<string, Chat>) => (all[id] ? { ...all, [id]: { ...all[id], messages: all[id].messages.filter((m) => m.id !== msgId) } } : all);
      if (db) {
        const c = sb();
        if (!c || msgId.startsWith('tmp-')) return false;
        setChats(drop);
        const { data, error } = await c.from('messages').delete().eq('id', msgId).select('id');
        if (error || !data?.length) {
          // не успели (прошло 5 минут) или нет прав — вернём как было
          if (me) void loadDbChats(me).then(setChats);
          return false;
        }
        return true;
      }
      const all = read();
      const m = all[id]?.messages.find((x) => x.id === msgId);
      if (!m || !canDelete(m.at)) return false;
      const next = drop(all);
      write(next);
      setChats(next);
      return true;
    },
    [db, me],
  );

  /** Удалить диалог у себя: у собеседника переписка остаётся */
  const deleteChat = useCallback(
    async (id: string): Promise<boolean> => {
      const p = parseChatId(id);
      if (!p) return false;
      if (db) {
        const c = sb();
        if (!c) return false;
        const { error } = await c.from('chat_hidden').upsert({ listing_id: p.propertyId, guest_id: p.guestId, hidden_at: new Date().toISOString() });
        if (error) {
          console.warn('[db] удаление диалога:', error.message);
          return false;
        }
        setChats((all) => {
          const { [id]: _gone, ...rest } = all;
          return rest;
        });
        void clearChatNotifications(id);
        return true;
      }
      const { [id]: _gone, ...rest } = read();
      write(rest);
      setChats(rest);
      return true;
    },
    [db],
  );

  /** Обновить переписку вручную (жест «потянуть вниз») */
  const refresh = useCallback(async () => {
    if (db) {
      if (me) setChats(await loadDbChats(me));
    } else setChats(read());
    window.dispatchEvent(new Event(READ_EVENT));
  }, [db, me]);

  return { chats, ready, send, markSeen, deleteMessage, deleteChat, refresh };
}

/** Своё сообщение можно удалить в первые 5 минут */
export const DELETE_WINDOW_MS = 5 * 60 * 1000;
export const canDelete = (at: string) => Date.now() - new Date(at).getTime() < DELETE_WINDOW_MS;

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
