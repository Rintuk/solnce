'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { asset } from '@/lib/routes';

/**
 * ВРЕМЕННО: проверка уведомлений радара (строка в профиле). Ничего не отправляет на сервер.
 * Если пуши разрешены — показывает три настоящих системных уведомления; иначе — их вид на экране.
 */
const SAMPLES = [
  { title: 'Радар: новое жильё — Бостери', body: 'Дом у озера «Лазурный» · 6 500 сом/сутки', url: '/property?id=morskoy-briz', tag: 'radar-test-new', icon: 'found' },
  { title: 'Радар: цена снизилась — Чолпон-Ата', body: 'Коттедж «Сосны»: 9 000 → 7 500 сом/сутки', url: '/property?id=morskoy-briz', tag: 'radar-test-price', icon: 'discount' },
  { title: 'Радар: освободились даты — Чолпон-Ата', body: 'Вилла «Иссык-Куль бриз» свободно 12.07–18.07', url: '/property?id=morskoy-briz', tag: 'radar-test-dates', icon: 'found' },
];
const EVENT = 'radar-push-test';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Запустить проверку (вызывается из профиля) */
export const startRadarPushTest = () => window.dispatchEvent(new Event(EVENT));

async function systemPushes(): Promise<boolean> {
  if (!('Notification' in window)) return false;
  let perm = Notification.permission;
  if (perm === 'default') perm = await Notification.requestPermission();
  if (perm !== 'granted') return false;
  const reg = 'serviceWorker' in navigator ? await Promise.race([navigator.serviceWorker.getRegistration(), wait(2500).then(() => undefined)]) : undefined;
  for (const s of SAMPLES) {
    const opts: NotificationOptions = { body: `${s.body} (тест)`, icon: asset(`/icons/push/${s.icon}.png`), badge: asset('/icons/badge-96.png'), tag: s.tag, data: { url: s.url } };
    if (reg) await reg.showNotification(s.title, opts);
    else new Notification(s.title, opts);
    await wait(1400);
  }
  return true;
}

export function RadarPushTest() {
  const [cards, setCards] = useState<typeof SAMPLES>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    const run = async () => {
      setNote('');
      let ok = false;
      try {
        ok = await systemPushes();
      } catch {
        ok = false;
      }
      if (ok) {
        setNote('Отправил 3 тестовых пуша — посмотри шторку уведомлений');
        setTimeout(() => setNote(''), 5000);
        return;
      }
      // пуши недоступны — показываем, как они выглядят
      setNote('Пуши здесь недоступны — вот как выглядят уведомления радара');
      setCards([]);
      for (let i = 0; i < SAMPLES.length; i++) {
        await wait(i ? 900 : 200);
        setCards((c) => [...c, SAMPLES[i]]);
      }
      await wait(9000);
      setCards([]);
      setNote('');
    };
    window.addEventListener(EVENT, run);
    return () => window.removeEventListener(EVENT, run);
  }, []);

  if (!note && !cards.length) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-2 z-[90] flex flex-col items-center gap-2 px-3" aria-live="polite">
      {note && <p className="pointer-events-auto rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white shadow-soft">{note}</p>}
      {cards.map((c) => (
        <Link
          key={c.tag}
          href={c.url}
          onClick={() => setCards([])}
          className="push-in pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-[20px] border border-white/60 bg-white/90 p-3 shadow-[0_12px_30px_rgba(10,47,53,0.22)] backdrop-blur-md"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={asset('/icons/icon-192.png')} alt="" className="h-10 w-10 shrink-0 rounded-xl" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between text-[11px] text-muted">
              <span className="font-semibold uppercase tracking-wide">Uplace</span>
              <span>сейчас</span>
            </span>
            <span className="block truncate text-sm font-semibold">{c.title}</span>
            <span className="block text-sm text-ink/80">{c.body}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
