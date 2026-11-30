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
  offer_price: number | null;
  offer_status: 'sent' | 'accepted' | 'declined' | null;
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
  status: 'sent' | 'accepted' | 'declined';
  expires_at: string;
  created_at: string;
}

/** Предложение ещё можно принять */
export const offerOpen = (o: Offer) => o.status !== 'declined' && new Date(o.expires_at).getTime() > Date.now();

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
    async (row: DemandRow, price: number, message: string): Promise<{ error?: string }> => {
      const c = sb();
      if (!c) return { error: 'В демо-версии предложения не отправляются' };
      const { error } = await c.rpc('make_offer', { p_radar: row.radar_id, p_listing: row.listing_id, p_price: Math.round(price), p_message: message || null });
      if (error) return { error: error.message || 'Не удалось отправить' };
      setItems((xs) => xs.map((x) => (x.radar_id === row.radar_id && x.listing_id === row.listing_id ? { ...x, offer_price: Math.round(price), offer_status: 'sent' } : x)));
      return {};
    },
    [],
  );

  return { items, ready, reload: load, makeOffer };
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
