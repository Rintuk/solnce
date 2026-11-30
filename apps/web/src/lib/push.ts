'use client';

import { useCallback, useEffect, useState } from 'react';
import { sb } from '@/lib/db';
import { isIos, isStandalone } from '@/lib/pwa';

/** Публичный ключ VAPID (пара к VAPID_PRIVATE_KEY в секретах функции push-send). Публичный — можно в коде */
export const VAPID_PUBLIC_KEY = 'BPv2HPB3VZv5wJGJLFpKegUalM7hqIn5EW5M5wwWjsGUGE7m2enZtGg4P6EwisqqVKjSxZOQZgZ2X4iQZf1QcjI';

export type PushState =
  | 'unsupported' // браузер не умеет пуши
  | 'ios-install' // iPhone: пуши только в установленном приложении (Safari → «На экран „Домой“»)
  | 'demo' // демо без базы
  | 'denied' // запрещены в настройках
  | 'off' // можно включить
  | 'on'; // включены на этом устройстве

const b64ToBytes = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

const supported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!supported()) return null;
  try {
    return (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.ready);
  } catch {
    return null;
  }
}

async function currentState(): Promise<PushState> {
  if (typeof window === 'undefined') return 'unsupported';
  if (isIos() && !isStandalone()) return 'ios-install';
  if (!supported()) return 'unsupported';
  if (!sb()) return 'demo';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

async function saveSubscription(sub: PushSubscription): Promise<string | null> {
  const c = sb();
  if (!c) return 'Нет связи с сервером';
  const j = sub.toJSON();
  const { error } = await c
    .from('push_subscriptions')
    .upsert({ endpoint: sub.endpoint, p256dh: j.keys?.p256dh ?? '', auth: j.keys?.auth ?? '', user_agent: navigator.userAgent.slice(0, 300) }, { onConflict: 'endpoint' });
  return error ? error.message : null;
}

/** Пуши на этом устройстве: состояние, включить, выключить */
export function usePush() {
  const [state, setState] = useState<PushState>('off');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => void currentState().then(setState), []);
  useEffect(refresh, [refresh]);

  const enable = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setState(perm === 'denied' ? 'denied' : 'off');
        return;
      }
      const reg = await registration();
      if (!reg) throw new Error('Приложение ещё загружается — попробуйте через пару секунд');
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY) }));
      const err = await saveSubscription(sub);
      if (err) throw new Error(err);
      setState('on');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось включить уведомления');
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const reg = await registration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await sb()?.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
        await sub.unsubscribe();
      }
      setState('off');
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, error, enable, disable };
}

/** Тот же аккаунт: подписка устройства привязывается к вошедшему (после входа — переподписываем) */
export async function resyncPush() {
  if ((await currentState()) !== 'on') return;
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) await saveSubscription(sub);
}
