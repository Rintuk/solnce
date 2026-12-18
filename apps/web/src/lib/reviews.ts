'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getProperty, getHost } from '@solnce/api-client';
import { sb, isTestBooking } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useApp } from '@/lib/store';

/**
 * Отзывы в обе стороны: гость оценивает жильё и хозяина, хозяин — гостя.
 * Писать можно после выезда, 14 дней. Отзыв открывается сразу после отправки.
 * Отзывы о гостях видят только хозяева — сам гость их не видит.
 * Тестовые брони примеров (test-…) и демо без базы — отзывы хранятся только в этом браузере и видны сразу.
 */
export type ReviewSide = 'guest' | 'host';

export interface ReviewRow {
  id: string;
  booking_id: string | null;
  direction: ReviewSide;
  author_id: string | null;
  target_id: string | null;
  listing_id: string | null;
  /** Категория номера из брони (пансионат, отель, хостел) — для оценки именно этого номера */
  room_id?: string | null;
  author_name: string;
  rating: number;
  scores: Record<string, number>;
  text: string;
  reply: string | null;
  reply_at: string | null;
  stay_month: string | null;
  published_at: string | null;
  window_ends: string;
  created_at: string;
}

/** Поездка, о которой можно (или уже) написать отзыв */
export interface ReviewTask {
  booking_id: string;
  side: ReviewSide;
  listing_id: string | null;
  listing_title: string | null;
  other_id: string | null;
  other_name: string;
  check_in: string;
  check_out: string;
  deadline: string;
  my_rating: number | null;
  my_open: boolean;
  theirs_written: boolean;
  /** Тестовая бронь примера — отзыв только в этом браузере */
  test?: boolean;
}

export interface ReviewInput {
  rating: number;
  scores: Record<string, number>;
  text: string;
}

/** Оценки по пунктам */
export const SCORE_ITEMS: Record<ReviewSide, { id: string; label: string }[]> = {
  guest: [
    { id: 'clean', label: 'Чистота' },
    { id: 'accuracy', label: 'Как в описании' },
    { id: 'communication', label: 'Общение с хозяином' },
    { id: 'value', label: 'Цена и качество' },
  ],
  host: [
    { id: 'clean', label: 'Порядок после выезда' },
    { id: 'communication', label: 'Общение' },
    { id: 'rules', label: 'Соблюдение правил' },
  ],
};

export const RATING_WORDS = ['', 'Плохо', 'Так себе', 'Нормально', 'Хорошо', 'Отлично'];
export const TEXT_MAX = 1000;

/** 4.87 → «4,87»; digits — знаков после запятой */
export const formatRating = (v: number, digits = 2) => v.toFixed(digits).replace('.', ',');

/** «октябрь 2026» */
export function stayLabel(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }).replace(/\s*г\.?$/, '');
}

const today = () => new Date().toISOString().slice(0, 10);
export const reviewOpen = (r: ReviewRow) => !!r.published_at || new Date(r.window_ends) <= new Date();
/** Можно ещё написать: отзыва нет и срок не вышел */
export const canWrite = (t: ReviewTask) => t.my_rating == null && t.deadline >= today();
/** Сколько дней осталось написать */
export function daysLeft(t: ReviewTask): number {
  return Math.max(0, Math.round((Date.parse(t.deadline) - Date.parse(today())) / 864e5));
}

/* ---------- Отзывы в браузере (тестовые брони и демо) ---------- */
const LOCAL_KEY = 'solnce-reviews-v1';
function readLocal(): ReviewRow[] {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function writeLocal(list: ReviewRow[]) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(0, 200)));
  } catch {
    /* без хранилища */
  }
}

function cleanInput(side: ReviewSide, v: ReviewInput): ReviewInput {
  const allowed = new Set(SCORE_ITEMS[side].map((x) => x.id));
  const scores: Record<string, number> = {};
  for (const [k, n] of Object.entries(v.scores)) if (allowed.has(k) && n >= 1 && n <= 5) scores[k] = Math.round(n);
  return { rating: Math.min(5, Math.max(1, Math.round(v.rating))), scores, text: v.text.trim().slice(0, TEXT_MAX) };
}

const RU_ERRORS: [RegExp, string][] = [
  [/duplicate|unique/i, 'Отзыв об этой поездке уже есть'],
  [/после выезда/, 'Отзыв можно оставить после выезда'],
  [/Срок/, 'Срок для отзыва прошёл — 14 дней после выезда'],
];
const ruError = (m: string) => RU_ERRORS.find(([re]) => re.test(m))?.[1] ?? (/[а-я]/i.test(m) ? m : 'Не удалось отправить отзыв');

/** Мои поездки для отзывов и отправка отзыва */
export function useReviewTasks() {
  const { signedIn, user, profile } = useAuth();
  const uid = signedIn ? (user?.id ?? profile?.id) : undefined;
  const { bookings } = useApp();
  const [dbTasks, setDbTasks] = useState<ReviewTask[]>([]);
  const [local, setLocal] = useState<ReviewRow[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    setLocal(readLocal());
    const c = sb();
    if (!c || !uid) {
      setDbTasks([]);
      setReady(true);
      return;
    }
    const { data, error } = await c.rpc('my_review_tasks');
    if (error) console.warn('[reviews] поездки:', error.message);
    setDbTasks(((data ?? []) as ReviewTask[]).map((t) => ({ ...t, my_rating: t.my_rating ?? null })));
    setReady(true);
  }, [uid]);
  useEffect(() => {
    void load();
  }, [load]);

  // тестовые брони примеров (и брони демо без базы): гость оценивает сразу, без ожидания выезда
  const localTasks = useMemo<ReviewTask[]>(() => {
    if (!uid) return [];
    const demo = !sb();
    return bookings
      .filter((b) => b.guestId === uid && b.status !== 'cancelled' && (isTestBooking(b) || (demo && b.status !== 'pending')))
      .map((b) => {
        const p = getProperty(b.propertyId);
        const mine = local.find((r) => r.booking_id === b.id);
        const end = new Date(Date.parse(b.checkOut) + 14 * 864e5).toISOString().slice(0, 10);
        return {
          booking_id: b.id,
          side: 'guest' as const,
          listing_id: b.propertyId,
          listing_title: p?.title ?? null,
          other_id: null,
          other_name: (p && getHost(p.hostId)?.name) || 'Хозяин',
          check_in: b.checkIn,
          check_out: b.checkOut,
          deadline: end < today() ? today() : end,
          my_rating: mine?.rating ?? null,
          my_open: !!mine,
          theirs_written: false,
          test: true,
        };
      });
  }, [bookings, local, uid]);

  const tasks = useMemo(() => [...localTasks, ...dbTasks], [localTasks, dbTasks]);

  const submit = useCallback(
    async (t: ReviewTask, input: ReviewInput): Promise<{ error?: string }> => {
      const v = cleanInput(t.side, input);
      if (!uid) return { error: 'Войдите, чтобы оставить отзыв' };
      if (t.test) {
        const now = new Date().toISOString();
        const r: ReviewRow = {
          id: `lr-${Date.now().toString(36)}`,
          booking_id: t.booking_id,
          direction: t.side,
          author_id: uid,
          target_id: null,
          listing_id: t.listing_id,
          author_name: profile?.full_name?.trim().split(/\s+/)[0] ?? '',
          ...v,
          reply: null,
          reply_at: null,
          stay_month: `${t.check_out.slice(0, 7)}-01`,
          published_at: now,
          window_ends: now,
          created_at: now,
        };
        const list = [r, ...readLocal().filter((x) => x.booking_id !== t.booking_id)];
        writeLocal(list);
        setLocal(list);
        return {};
      }
      const c = sb();
      if (!c) return { error: 'Нет связи с сервером' };
      const { error } = await c.from('reviews').insert({ booking_id: t.booking_id, direction: t.side, rating: v.rating, scores: v.scores, text: v.text });
      if (error) return { error: ruError(error.message) };
      await load();
      return {};
    },
    [uid, profile?.full_name, load],
  );

  return { tasks, ready, submit, reload: load };
}

/** Ответить на отзыв о себе (один раз) */
async function replyDb(id: string, text: string): Promise<{ error?: string }> {
  const c = sb();
  if (!c) return { error: 'Нет связи с сервером' };
  const { error } = await c.rpc('reply_review', { p_id: id, p_text: text.trim().slice(0, TEXT_MAX) });
  return error ? { error: /[а-я]/i.test(error.message) ? error.message : 'Не удалось отправить ответ' } : {};
}

/** Отзывы обо мне и написанные мной */
export function useMyReviews() {
  const { signedIn, user, profile } = useAuth();
  const uid = signedIn ? (user?.id ?? profile?.id) : undefined;
  const [items, setItems] = useState<ReviewRow[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    const own = readLocal().filter((r) => r.author_id === uid);
    const c = sb();
    if (!c || !uid) {
      setItems(own);
      setReady(true);
      return;
    }
    const { data, error } = await c.from('reviews').select('*').or(`target_id.eq.${uid},author_id.eq.${uid}`).order('created_at', { ascending: false }).limit(200);
    if (error) console.warn('[reviews] мои отзывы:', error.message);
    setItems([...own, ...((data ?? []) as ReviewRow[])]);
    setReady(true);
  }, [uid]);
  useEffect(() => {
    void load();
  }, [load]);

  const aboutMe = useMemo(() => items.filter((r) => uid && r.target_id === uid && reviewOpen(r)), [items, uid]);
  const written = useMemo(() => items.filter((r) => uid && r.author_id === uid), [items, uid]);
  const reply = useCallback(
    async (id: string, text: string) => {
      const res = await replyDb(id, text);
      if (!res.error) await load();
      return res;
    },
    [load],
  );
  return { aboutMe, written, ready, reply, uid, reload: load };
}

/** Открытые отзывы гостей о жилье */
export function useListingReviews(listingId: string, enabled = true) {
  const [items, setItems] = useState<ReviewRow[]>([]);
  const load = useCallback(async () => {
    if (!enabled) return;
    const own = readLocal().filter((r) => r.listing_id === listingId && r.direction === 'guest');
    const c = sb();
    if (!c) {
      setItems(own);
      return;
    }
    const { data, error } = await c.from('reviews').select('*').eq('listing_id', listingId).eq('direction', 'guest').order('created_at', { ascending: false }).limit(200);
    if (error) console.warn('[reviews] отзывы объявления:', error.message);
    setItems([...own, ...((data ?? []) as ReviewRow[]).filter(reviewOpen)]);
  }, [listingId, enabled]);
  useEffect(() => {
    void load();
  }, [load]);
  const reply = useCallback(
    async (id: string, text: string) => {
      const res = await replyDb(id, text);
      if (!res.error) await load();
      return res;
    },
    [load],
  );
  return { items, reply };
}

export interface GuestRating {
  rating: number;
  count: number;
}

/** Рейтинг гостей — для хозяина (по id гостей) */
export function useGuestRatings(ids: (string | undefined)[]): Record<string, GuestRating> {
  const key = [...new Set(ids.filter((x): x is string => !!x && /^[0-9a-f-]{36}$/i.test(x)))].sort().join(',');
  const [map, setMap] = useState<Record<string, GuestRating>>({});
  useEffect(() => {
    const c = sb();
    if (!c || !key) return;
    let alive = true;
    void c.rpc('guest_ratings', { ids: key.split(',') }).then(({ data }) => {
      if (!alive) return;
      const m: Record<string, GuestRating> = {};
      for (const r of (data ?? []) as { guest_id: string; rating: number; reviews_count: number }[]) m[r.guest_id] = { rating: Number(r.rating), count: r.reviews_count };
      setMap(m);
    });
    return () => {
      alive = false;
    };
  }, [key]);
  return map;
}

/** Открытые отзывы хозяев о госте */
export async function fetchGuestReviews(guestId: string): Promise<ReviewRow[]> {
  const c = sb();
  if (!c) return [];
  const { data } = await c.from('reviews').select('*').eq('target_id', guestId).eq('direction', 'host').order('created_at', { ascending: false }).limit(30);
  return ((data ?? []) as ReviewRow[]).filter(reviewOpen);
}

/** Средние по пунктам (только где есть оценки) */
/** Оценки по пунктам, которые относятся к номеру (общение с хозяином — к объекту в целом) */
export const ROOM_SCORE_IDS = ['clean', 'accuracy', 'value'];

/** Оценка гостей по каждому номеру: средняя и сколько отзывов */
export function roomRatings(list: ReviewRow[]): Record<string, { rating: number; count: number }> {
  const out: Record<string, { rating: number; count: number }> = {};
  for (const r of list) {
    if (!r.room_id) continue;
    const o = (out[r.room_id] ??= { rating: 0, count: 0 });
    o.rating = (o.rating * o.count + r.rating) / (o.count + 1);
    o.count += 1;
  }
  return out;
}

export function scoreAverages(list: ReviewRow[], side: ReviewSide): { id: string; label: string; value: number }[] {
  return SCORE_ITEMS[side]
    .map((s) => {
      const vals = list.map((r) => r.scores?.[s.id]).filter((n): n is number => typeof n === 'number');
      return { ...s, value: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0 };
    })
    .filter((s) => s.value > 0);
}
