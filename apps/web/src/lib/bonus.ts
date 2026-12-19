'use client';

import { useCallback, useEffect, useState } from 'react';
import { dbOn, sb } from '@/lib/db';
import { useAuth } from '@/lib/auth';

/**
 * Бонусные баллы — этап 1, ТЕСТОВЫЙ РЕЖИМ (миграция 023, план — docs/ROADMAP.md раздел 2).
 * Видят и получают баллы только тестеры, которых отмечает администратор. Остальным раздел не показывается.
 * Только с настоящей базой: в демо-режиме бонусов нет.
 */
export type BonusKind = 'profile' | 'listing' | 'photos' | 'review' | 'trip' | 'friend' | 'gift' | 'admin' | 'revoke' | 'expire' | 'spend';

export interface BonusEntry {
  id: number;
  amount: number;
  kind: BonusKind;
  note: string;
  expires_at: string | null;
  remaining: number | null;
  created_at: string;
}

export interface BonusUnseen {
  id: number;
  amount: number;
  kind: BonusKind;
  note: string;
  gift: boolean;
}

export interface BonusState {
  on: boolean;
  /** Система ещё не запущена для всех — только тестеры */
  test?: boolean;
  balance?: number;
  expiring?: { amount: number; expires_at: string }[];
  /** Сколько регулярных (отзыв, поездка, друг) набрано в этом месяце — потолок 100 */
  month_regular?: number;
  history?: BonusEntry[];
  unseen?: BonusUnseen[];
}

export const BONUS_MONTH_CAP = 100;

/** Подписи операций для истории */
export const BONUS_KIND: Record<BonusKind, string> = {
  profile: 'Профиль',
  listing: 'Объявление',
  photos: 'Фото',
  review: 'Отзыв',
  trip: 'Поездка',
  friend: 'Друг',
  gift: 'Подарок',
  admin: 'От администрации',
  revoke: 'Списание',
  expire: 'Сгорание',
  spend: 'Трата',
};

/** Как заработать — по плану (ROADMAP, раздел 2) */
export const BONUS_RULES: { what: string; points: string; how: string; host?: boolean }[] = [
  { what: 'Профиль заполнен полностью: имя, фото, телефон, пара слов о себе', points: '30', how: 'один раз' },
  { what: 'Первое объявление опубликовано', points: '50', how: 'один раз', host: true },
  { what: '10 и больше фото в объявлении', points: '20', how: 'один раз', host: true },
  { what: 'Поездка состоялась (бронь завершена)', points: '10', how: 'с одним человеком — раз в 30 дней' },
  { what: 'Отзыв с текстом', points: '10', how: 'до 3 в месяц' },
  { what: 'Друг пришёл по приглашению и съездил в первую поездку', points: '50 (другу — 30)', how: 'скоро' },
];

/** Мои баллы. refresh() — перечитать (после подарка, по возвращении на вкладку) */
export function useBonus() {
  const { signedIn, profile } = useAuth();
  const [state, setState] = useState<BonusState | null>(null);
  const db = dbOn();
  const uid = profile?.id;
  const admin = profile?.role === 'admin'; // администратору баллы не нужны — нигде не показываем

  const refresh = useCallback(async () => {
    if (!db || !signedIn || !uid || admin) {
      setState({ on: false });
      return;
    }
    const { data, error } = await sb()!.rpc('my_bonus');
    if (error) {
      // миграция 023 ещё не выполнена или нет связи — просто не показываем бонусы
      console.warn('[bonus]', error.message);
      setState({ on: false });
      return;
    }
    setState((data ?? { on: false }) as BonusState);
  }, [db, signedIn, uid, admin]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { bonus: state, refresh };
}

/** Отметить подарки и плашки «+N» как показанные */
export async function markBonusSeen(ids: number[]) {
  if (!ids.length || !dbOn()) return;
  const { error } = await sb()!.rpc('bonus_seen', { p_ids: ids });
  if (error) console.warn('[bonus] seen:', error.message);
}

/** Администратор: начислить (amount > 0) или списать (amount < 0) баллы тестеру */
export async function adminBonusAdjust(userId: string, amount: number, note: string, gift: boolean): Promise<{ error?: string }> {
  if (!dbOn()) return { error: 'Бонусы работают только с настоящей базой' };
  const { error } = await sb()!.rpc('admin_bonus_adjust', { p_user: userId, p_amount: amount, p_note: note, p_gift: gift });
  return error ? { error: error.message } : {};
}

/** Администратор: балансы тестеров */
export async function adminBonusBalances(): Promise<Record<string, number>> {
  if (!dbOn()) return {};
  const { data, error } = await sb()!.rpc('admin_bonus_balances');
  if (error) {
    console.warn('[bonus] balances:', error.message);
    return {};
  }
  const out: Record<string, number> = {};
  for (const r of (data ?? []) as { user_id: string; balance: number }[]) out[r.user_id] = r.balance;
  return out;
}

/** «1 балл / 2 балла / 5 баллов» */
export function pointsWord(n: number) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return 'баллов';
  if (b === 1) return 'балл';
  if (b >= 2 && b <= 4) return 'балла';
  return 'баллов';
}
