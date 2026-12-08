'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { GiftBalloons } from '@/components/gift/GiftBalloons';
import { markBonusSeen, pointsWord, useBonus, type BonusUnseen } from '@/lib/bonus';

// Где подарок мешает: вход и регистрация, оформление брони, редактор объявления
const QUIET = ['/login', '/welcome', '/auth', '/booking', '/host/objects/edit'];

/**
 * Новые начисления баллов (только у тестеров бонусов):
 * крупные — «подарок на шариках» (по очереди), мелкие (+10 за отзыв, поездку) — короткая плашка.
 * Проверяет при открытии сайта, при возвращении на вкладку и раз в 2 минуты.
 */
export function BonusNotifier() {
  const pathname = usePathname() ?? '';
  const { bonus, refresh } = useBonus();
  const [gift, setGift] = useState<BonusUnseen | null>(null);
  const [toast, setToast] = useState<BonusUnseen | null>(null);
  const done = useRef(new Set<number>());

  useEffect(() => {
    const again = () => document.visibilityState === 'visible' && void refresh();
    document.addEventListener('visibilitychange', again);
    const id = setInterval(again, 120_000);
    return () => {
      document.removeEventListener('visibilitychange', again);
      clearInterval(id);
    };
  }, [refresh]);

  const quiet = QUIET.some((p) => pathname.startsWith(p));
  useEffect(() => {
    if (!bonus?.on || quiet || gift || toast) return;
    const next = (bonus.unseen ?? []).find((u) => !done.current.has(u.id));
    if (!next) return;
    done.current.add(next.id);
    if (next.gift) setGift(next);
    else {
      setToast(next);
      void markBonusSeen([next.id]);
    }
  }, [bonus, quiet, gift, toast]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  return (
    <>
      {gift && (
        <GiftBalloons
          key={gift.id}
          amount={`+${gift.amount} ${pointsWord(gift.amount)}`}
          message={gift.note || 'Подарок от Uplace'}
          onClose={() => {
            void markBonusSeen([gift.id]).then(refresh);
            setGift(null);
          }}
        />
      )}
      {toast && (
        <div role="status" className="bonus-toast fixed inset-x-0 top-20 z-[70] mx-auto flex w-max max-w-[92vw] items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-soft">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F7B733] text-base text-ink" aria-hidden="true">
            ★
          </span>
          +{toast.amount} {pointsWord(toast.amount)}
          <span className="font-normal text-white/75">· {toast.note}</span>
        </div>
      )}
    </>
  );
}
