'use client';

import { useCallback, useEffect, useState } from 'react';
import { sb } from './db';
import { BASE_PATH } from './routes';

/**
 * Купоны партнёров (миграция 029). Гость берёт купон → показывает QR → официант
 * наводит камеру своего телефона, вводит ПИН точки → «Погасить».
 * Работает только с базой; без неё (демо) — сообщение «на рабочем сайте».
 */

export const NO_DB = 'Купоны работают на рабочем сайте';

/** Идущая акция — то, что видит гость */
export interface Promo {
  id: string;
  partner: string;
  offer: string;
  terms: string;
  city: string | null;
  ends: string;
  days: number[];
  hourFrom: number | null;
  hourTo: number | null;
  couponDays: number;
  left: number;
  total: number;
}

export type CouponStatus = 'issued' | 'redeemed' | 'expired';

export interface MyCoupon {
  id: string;
  token: string;
  code: string;
  status: CouponStatus;
  createdAt: string;
  expiresAt: string;
  redeemedAt: string | null;
  partner: string;
  offer: string;
  terms: string;
  days: number[];
  hourFrom: number | null;
  hourTo: number | null;
  point: string | null;
  guest: string;
}

/* ---------- Подписи ---------- */

const DAY = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];

/** «Пн–Пт, 12:00–17:00», «Каждый день» */
export function scheduleLabel(days: number[], from: number | null, to: number | null): string {
  const d = [...days].sort((a, b) => a - b);
  let dl: string;
  if (d.length === 7) dl = 'Каждый день';
  else if (d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1] + 1)) dl = `${DAY[d[0] - 1]}–${DAY[d[d.length - 1] - 1]}`;
  else dl = d.map((x) => DAY[x - 1]).join(', ');
  dl = dl.charAt(0).toUpperCase() + dl.slice(1);
  return from == null || to == null ? dl : `${dl}, ${String(from).padStart(2, '0')}:00–${String(to).padStart(2, '0')}:00`;
}

/** «UP-7K3F-92XQ» */
export const prettyCode = (code: string) => `UP-${code.slice(0, 4)}-${code.slice(4)}`;

/** Адрес страницы погашения — его кодирует QR */
export const redeemUrl = (token: string) => `${typeof window === 'undefined' ? '' : window.location.origin}${BASE_PATH}/c?k=${token}`;

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bishkek' });
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'Asia/Bishkek' });

/** «Сгорает завтра», «Ещё 6 дней» */
export function leftLabel(expiresAt: string): { text: string; soon: boolean } {
  const ms = new Date(expiresAt).getTime() - Date.now();
  const days = Math.ceil(ms / 86400000);
  if (ms < 86400000) return { text: ms < 3600000 * 6 ? 'Сгорает сегодня' : 'Сгорает завтра', soon: true };
  const w = days % 10 === 1 && days % 100 !== 11 ? 'день' : [2, 3, 4].includes(days % 10) && ![12, 13, 14].includes(days % 100) ? 'дня' : 'дней';
  return { text: `Ещё ${days} ${w}`, soon: days <= 2 };
}

/* ---------- Гость ---------- */

type PromoRow = {
  id: string; partner: string; offer: string; terms: string; city: string | null; ends: string; days: number[];
  hour_from: number | null; hour_to: number | null; coupon_days: number; left_count: number; total_limit: number;
};
const fromPromoRow = (r: PromoRow): Promo => ({
  id: r.id, partner: r.partner, offer: r.offer, terms: r.terms, city: r.city, ends: r.ends, days: r.days,
  hourFrom: r.hour_from, hourTo: r.hour_to, couponDays: r.coupon_days, left: r.left_count, total: r.total_limit,
});

/** Идущие акции; city — показать только для этого города (и акции «везде») */
export function usePromos(city?: string): { promos: Promo[]; ready: boolean } {
  const [promos, setPromos] = useState<Promo[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const c = sb();
    if (!c) {
      setReady(true);
      return;
    }
    let alive = true;
    void c
      .from('promos_public')
      .select('*')
      .then(({ data }) => {
        if (!alive) return;
        const all = ((data ?? []) as PromoRow[]).map(fromPromoRow);
        const norm = (s: string) => s.trim().toLowerCase();
        setPromos(city === undefined ? all : all.filter((p) => !p.city || norm(p.city) === norm(city)));
        setReady(true);
      });
    return () => {
      alive = false;
    };
  }, [city]);
  return { promos, ready };
}

export async function fetchPromo(id: string): Promise<Promo | null> {
  const c = sb();
  if (!c) return null;
  const { data } = await c.from('promos_public').select('*').eq('id', id).maybeSingle();
  return data ? fromPromoRow(data as PromoRow) : null;
}

/** Показ или нажатие — для статистики партнёра (раз за сессию на акцию) */
export function promoEvent(id: string, kind: 'view' | 'click') {
  const c = sb();
  if (!c) return;
  const key = `solnce-promo-${kind}-${id}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch {
    /* без хранилища — считаем каждый раз */
  }
  void c.rpc('promo_event', { p_promo: id, p_kind: kind });
}

export async function takeCoupon(promoId: string): Promise<{ token?: string; error?: string }> {
  const c = sb();
  if (!c) return { error: NO_DB };
  const { data, error } = await c.rpc('coupon_take', { p_promo: promoId });
  if (error) return { error: /[а-яё]/i.test(error.message) ? error.message : 'Не получилось. Попробуйте ещё раз.' };
  const row = (Array.isArray(data) ? data[0] : data) as { token: string } | undefined;
  return row ? { token: row.token } : { error: 'Не получилось. Попробуйте ещё раз.' };
}

type MyRow = {
  id: string; token: string; code: string; status: CouponStatus; created_at: string; expires_at: string; redeemed_at: string | null;
  partner: string; offer: string; terms: string; days: number[]; hour_from: number | null; hour_to: number | null; point: string | null; guest: string;
};

export function useMyCoupons(): { coupons: MyCoupon[]; ready: boolean; reload: () => void } {
  const [coupons, setCoupons] = useState<MyCoupon[]>([]);
  const [ready, setReady] = useState(false);
  const load = useCallback(() => {
    const c = sb();
    if (!c) {
      setReady(true);
      return;
    }
    void c.rpc('my_coupons').then(({ data }) => {
      setCoupons(
        ((data ?? []) as MyRow[]).map((r) => ({
          id: r.id, token: r.token, code: r.code, status: r.status, createdAt: r.created_at, expiresAt: r.expires_at, redeemedAt: r.redeemed_at,
          partner: r.partner, offer: r.offer, terms: r.terms, days: r.days, hourFrom: r.hour_from, hourTo: r.hour_to, point: r.point, guest: r.guest,
        })),
      );
      setReady(true);
    });
  }, []);
  useEffect(() => {
    load();
    // купон погасили, пока экран открыт — обновим при возврате на вкладку
    const onVis = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [load]);
  return { coupons, ready, reload: load };
}

/* ---------- Официант ---------- */

export interface CouponInfo {
  status: CouponStatus;
  partner: string;
  offer: string;
  terms: string;
  expiresAt: string;
  redeemedAt: string | null;
  point: string | null;
  guest: string;
  days: number[];
  hourFrom: number | null;
  hourTo: number | null;
}

export async function fetchCouponInfo(token: string): Promise<CouponInfo | null | 'nodb'> {
  const c = sb();
  if (!c) return 'nodb';
  const { data } = await c.rpc('coupon_info', { p_token: token });
  const r = (Array.isArray(data) ? data[0] : data) as
    | { status: CouponStatus; partner: string; offer: string; terms: string; expires_at: string; redeemed_at: string | null; point: string | null; guest: string; days: number[]; hour_from: number | null; hour_to: number | null }
    | undefined;
  if (!r) return null;
  return {
    status: r.status, partner: r.partner, offer: r.offer, terms: r.terms, expiresAt: r.expires_at, redeemedAt: r.redeemed_at,
    point: r.point, guest: r.guest, days: r.days, hourFrom: r.hour_from, hourTo: r.hour_to,
  };
}

export type RedeemResult =
  | { status: 'ok'; offer: string; partner: string; point: string; guest: string; redeemed_at: string; points: number }
  | { status: 'used'; redeemed_at: string; point: string | null }
  | { status: 'expired'; expires_at: string }
  | { status: 'off_hours'; days: number[]; hour_from: number | null; hour_to: number | null }
  | { status: 'wrong_pin'; tries_left: number }
  | { status: 'locked'; minutes: number }
  | { status: 'not_found' }
  | { status: 'blocked' }
  | { status: 'error'; message: string };

export async function redeemCoupon(key: string, pin: string): Promise<RedeemResult> {
  const c = sb();
  if (!c) return { status: 'error', message: NO_DB };
  const { data, error } = await c.rpc('coupon_redeem', { p_key: key, p_pin: pin });
  if (error || !data) return { status: 'error', message: 'Нет связи с сервером. Попробуйте ещё раз.' };
  return data as RedeemResult;
}

/* ---------- Администратор ---------- */

export interface Partner { id: string; name: string; contact: string; created_at: string }
export interface Point { id: string; partner_id: string; name: string; address: string; has_pin: boolean }
export interface PromoAdmin {
  id: string; partner_id: string; offer: string; terms: string; city: string | null; starts: string; ends: string; days: number[];
  hour_from: number | null; hour_to: number | null; coupon_days: number; total_limit: number; per_user: number;
  price: number | null; paid: boolean; paused: boolean; views: number; clicks: number; created_at: string;
}
export interface CouponAdmin { id: string; promo_id: string; code: string; status: 'issued' | 'redeemed'; created_at: string; expires_at: string; redeemed_at: string | null; point_id: string | null }

export function useCouponAdmin() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [points, setPoints] = useState<Point[]>([]);
  const [promos, setPromos] = useState<PromoAdmin[]>([]);
  const [coupons, setCoupons] = useState<CouponAdmin[]>([]);
  const [ready, setReady] = useState(false);
  const load = useCallback(async () => {
    const c = sb();
    if (!c) {
      setReady(true);
      return;
    }
    const [pa, pt, pr, cp] = await Promise.all([
      c.from('partners').select('id,name,contact,created_at').order('created_at', { ascending: false }),
      c.from('partner_points').select('id,partner_id,name,address,pin_hash').order('created_at'),
      c.from('promos').select('*').order('created_at', { ascending: false }),
      c.from('coupons').select('id,promo_id,code,status,created_at,expires_at,redeemed_at,point_id').order('created_at', { ascending: false }).limit(5000),
    ]);
    setPartners((pa.data ?? []) as Partner[]);
    setPoints(((pt.data ?? []) as (Omit<Point, 'has_pin'> & { pin_hash: string | null })[]).map(({ pin_hash, ...p }) => ({ ...p, has_pin: !!pin_hash })));
    setPromos((pr.data ?? []) as PromoAdmin[]);
    setCoupons((cp.data ?? []) as CouponAdmin[]);
    setReady(true);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const run = useCallback(
    async (q: PromiseLike<{ error: { message: string } | null }>): Promise<string | undefined> => {
      const { error } = await q;
      if (error) return error.message;
      await load();
      return undefined;
    },
    [load],
  );
  const c = () => sb()!;
  return {
    partners, points, promos, coupons, ready, reload: load,
    savePartner: (p: { id?: string; name: string; contact: string }) =>
      run(p.id ? c().from('partners').update({ name: p.name, contact: p.contact }).eq('id', p.id) : c().from('partners').insert({ name: p.name, contact: p.contact })),
    deletePartner: (id: string) => run(c().from('partners').delete().eq('id', id)),
    savePoint: (p: { id?: string; partner_id: string; name: string; address: string }) =>
      run(p.id ? c().from('partner_points').update({ name: p.name, address: p.address }).eq('id', p.id) : c().from('partner_points').insert(p)),
    deletePoint: (id: string) => run(c().from('partner_points').delete().eq('id', id)),
    newPin: async (pointId: string): Promise<{ pin?: string; error?: string }> => {
      const { data, error } = await c().rpc('point_new_pin', { p_point: pointId });
      if (error) return { error: error.message };
      await load();
      return { pin: data as string };
    },
    savePromo: (p: Omit<PromoAdmin, 'id' | 'views' | 'clicks' | 'created_at'> & { id?: string }) => {
      const { id, partner_id, offer, terms, city, starts, ends, days, hour_from, hour_to, coupon_days, total_limit, per_user, price, paid, paused } = p;
      const row = { partner_id, offer, terms, city, starts, ends, days, hour_from, hour_to, coupon_days, total_limit, per_user, price, paid, paused };
      return run(id ? c().from('promos').update(row).eq('id', id) : c().from('promos').insert(row));
    },
    deletePromo: (id: string) => run(c().from('promos').delete().eq('id', id)),
  };
}
