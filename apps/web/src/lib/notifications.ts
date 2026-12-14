'use client';

import { useCallback, useEffect, useState } from 'react';
import { sb } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { resyncPush } from '@/lib/push';

export type NotificationKind =
  | 'radar_new'
  | 'radar_dates'
  | 'radar_price'
  | 'message'
  | 'booking_new'
  | 'booking_confirmed'
  | 'booking_cancelled'
  | 'trip_reminder'
  | 'moderation'
  | 'offer'
  | 'demand'
  | 'review'
  | 'support';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  url: string;
  read_at: string | null;
  created_at: string;
}

/**
 * Лента уведомлений (колокольчик). Создаёт их только база — по событиям (радар, брони, чат, модерация).
 * В демо без базы лента пустая.
 */
export function useNotifications() {
  const { signedIn, user } = useAuth();
  const uid = signedIn ? user?.id : undefined;
  const [items, setItems] = useState<AppNotification[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    const c = sb();
    if (!c || !uid) {
      setItems([]);
      setReady(true);
      return;
    }
    // сообщения чата сюда не попадают: у «Чата» свой счётчик, а пуш на телефон приходит как раньше
    const { data } = await c.from('notifications').select('id, kind, title, body, url, read_at, created_at').neq('kind', 'message').order('created_at', { ascending: false }).limit(100);
    setItems((data ?? []) as AppNotification[]);
    setReady(true);
  }, [uid]);

  useEffect(() => {
    void load();
  }, [load]);

  // новые — сразу (Realtime); устройство привязываем к вошедшему аккаунту
  useEffect(() => {
    const c = sb();
    if (!c || !uid) return;
    void resyncPush();
    const ch = c
      .channel(`notifications-${uid}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, () => void load())
      .subscribe();
    return () => {
      void c.removeChannel(ch);
    };
  }, [uid, load]);

  const markRead = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    const now = new Date().toISOString();
    setItems((xs) => xs.map((x) => (ids.includes(x.id) ? { ...x, read_at: x.read_at ?? now } : x)));
    await sb()?.from('notifications').update({ read_at: now }).in('id', ids);
  }, []);

  const remove = useCallback(async (id: string) => {
    setItems((xs) => xs.filter((x) => x.id !== id));
    await sb()?.from('notifications').delete().eq('id', id);
  }, []);

  const unread = items.filter((x) => !x.read_at).length;
  return { items, ready, unread, markRead, markAllRead: () => markRead(items.filter((x) => !x.read_at).map((x) => x.id)), remove, reload: load };
}

/**
 * Открыли чат — гасим его уведомления: в колокольчике (read_at) и в шторке телефона (пуш с тегом «message:<адрес>»).
 * Колокольчик обновится сам: он слушает изменения таблицы.
 */
export async function clearChatNotifications(chatId: string): Promise<void> {
  const url = `/messages?c=${chatId}`;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    (await reg?.getNotifications({ tag: `message:${url}` }))?.forEach((n) => n.close());
  } catch {
    /* без пушей — нечего закрывать */
  }
  await sb()?.from('notifications').update({ read_at: new Date().toISOString() }).eq('kind', 'message').eq('url', url).is('read_at', null);
}
