'use client';

import { useCallback, useEffect, useState } from 'react';
import { sb } from '@/lib/db';
import { useAuth } from '@/lib/auth';

/**
 * «Спрос рядом» и персональные предложения хозяев.
 * Хозяин видит радары гостей в своём посёлке/пансионате, которые почти подходят (цена до +30% или заняты даты),
 * и может предложить цену только этому гостю. Работает только с базой (в демо пусто).
 */
export type NearReason = 'price' | 'dates' | 'both';

export interface DemandRow {
  radar_id: string;
  listing_id: string;
  listing_title: string;
  listing_price: number;
  guests: number | null;
  check_in: string | null;
  check_out: string | null;
  budget: number | null;
  reason: NearReason;
  offer_id: string | null;
  offer_price: number | null;
  offer_status: 'sent' | 'accepted' | 'declined' | 'withdrawn' | 'expired' | null;
  offer_expires_at: string | null;
  created_at: string;
}

export interface Offer {
  id: string;
  radar_id: string;
  listing_id: string;
  guest_id: string;
  host_id: string;
  price: number;
  check_in: string | null;
  check_out: string | null;
  message: string | null;
  status: 'sent' | 'accepted' | 'declined' | 'withdrawn';
  expires_at: string;
  created_at: string;
}

/** Предложение ещё можно принять */
export const offerOpen = (o: Offer) => o.status === 'sent' && new Date(o.expires_at).getTime() > Date.now();

/** Сроки предложения на выбор хозяину (часы) */
export const OFFER_DURATIONS: { hours: number; label: string }[] = [
  { hours: 1, label: '1 час' },
  { hours: 3, label: '3 часа' },
  { hours: 6, label: '6 часов' },
  { hours: 12, label: '12 часов' },
  { hours: 24, label: 'Сутки' },
  { hours: 72, label: '3 дня' },
  { hours: 168, label: 'Неделя' },
  { hours: 336, label: '2 недели' },
];

/** «ещё 2 ч 15 мин», «ещё 3 дн» */
export function timeLeft(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'срок истёк';
  const min = Math.ceil(ms / 60000);
  if (min < 60) return `ещё ${min} мин`;
  const h = Math.floor(min / 60);
  if (h < 24) return `ещё ${h} ч${min % 60 ? ` ${min % 60} мин` : ''}`;
  const d = Math.floor(h / 24);
  return `ещё ${d} дн${h % 24 ? ` ${h % 24} ч` : ''}`;
}

/** Для хозяина: запросы гостей рядом с его объектами */
export function useDemand() {
  const { signedIn, user } = useAuth();
  const uid = signedIn ? user?.id : undefined;
  const [items, setItems] = useState<DemandRow[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    const c = sb();
    if (!c || !uid) {
      setItems([]);
      setReady(true);
      return;
    }
    const { data, error } = await c.rpc('demand_for_host');
    if (error) console.warn('[demand]', error.message);
    setItems((data ?? []) as DemandRow[]);
    setReady(true);
  }, [uid]);

  useEffect(() => {
    void load();
  }, [load]);

  const makeOffer = useCallback(
    async (row: DemandRow, price: number, message: string, hours: number): Promise<{ error?: string }> => {
      const c = sb();
      if (!c) return { error: 'В демо-версии предложения не отправляются' };
      const { error } = await c.rpc('make_offer', { p_radar: row.radar_id, p_listing: row.listing_id, p_price: Math.round(price), p_message: message || null, p_hours: hours });
      if (error) return { error: error.message || 'Не удалось отправить' };
      await load();
      return {};
    },
    [load],
  );

  /** Отозвать предложение досрочно */
  const withdraw = useCallback(
    async (row: DemandRow): Promise<{ error?: string }> => {
      const c = sb();
      if (!c || !row.offer_id) return { error: 'Нет предложения' };
      const { error } = await c.rpc('withdraw_offer', { p_offer: row.offer_id });
      if (error) return { error: error.message || 'Не удалось отозвать' };
      setItems((xs) => xs.map((x) => (x.offer_id === row.offer_id ? { ...x, offer_status: 'withdrawn' } : x)));
      return {};
    },
    [],
  );

  return { items, ready, reload: load, makeOffer, withdraw };
}

/** Для гостя: его предложения от хозяев */
export function useMyOffers() {
  const { signedIn, user } = useAuth();
  const uid = signedIn ? user?.id : undefined;
  const [items, setItems] = useState<Offer[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    const c = sb();
    if (!c || !uid) {
      setItems([]);
      setReady(true);
      return;
    }
    const { data } = await c.from('offers').select('*').eq('guest_id', uid).order('created_at', { ascending: false }).limit(100);
    setItems((data ?? []) as Offer[]);
    setReady(true);
  }, [uid]);

  useEffect(() => {
    void load();
  }, [load]);

  const decline = useCallback(async (id: string) => {
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, status: 'declined' } : x)));
    await sb()?.from('offers').update({ status: 'declined' }).eq('id', id);
  }, []);

  return { items, ready, decline, reload: load };
}

/** Одно предложение гостю по этому объявлению (из ссылки ?offer=… или последнее открытое) */
export function useOfferFor(listingId: string, offerId?: string | null) {
  const { items, ready, decline } = useMyOffers();
  const offer =
    (offerId ? items.find((o) => o.id === offerId && o.listing_id === listingId) : undefined) ??
    items.find((o) => o.listing_id === listingId && o.status === 'sent' && offerOpen(o));
  return { offer: offer && offerOpen(offer) ? offer : undefined, ready, decline };
}
