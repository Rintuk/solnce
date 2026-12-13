'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowser } from './supabase/client';
import { LOCAL_EVENTS, type EventKind, type TrackEvent } from './track';

/** Сводка для панели администратора — та же форма, что отдаёт admin_analytics (миграция 036) */
export interface Analytics {
  days: number;
  kpi: {
    visitors: [number, number];
    sessions: [number, number];
    searches: [number, number];
    views: [number, number];
    requests: [number, number];
    confirmed: [number, number];
    signups: [number, number];
    favorites: [number, number];
    returning: number;
    pages_per_visit: number | null;
  };
  daily: { day: string; visitors: number; searches: number; views: number; requests: number }[];
  /** визиты → поиск → объявление → начали бронь → отправили запрос */
  funnel: [number, number, number, number, number];
  queries: { text: string; n: number; found: number | null }[];
  zero: { text: string; filters: string; n: number }[];
  filters: { name: string; n: number }[];
  categories: { name: string; n: number }[];
  listings: { id: string; title: string | null; place: string | null; views: number; favs: number; opens: number; sent: number }[];
  hours: number[];
  weekdays: number[];
  devices: Partial<Record<'mobile' | 'tablet' | 'desktop', number>>;
  sources: { name: string; n: number }[];
  pages: { path: string; n: number }[];
  actions: Partial<Record<EventKind, number>>;
  recent_users: { id: string; name: string | null; avatar: string | null; role: string; provider: string | null; created_at: string; blocked: boolean; last_seen: string | null; actions: number }[];
}

const DAY = 864e5;
const TZ_SHIFT = 6 * 3600e3; // Бишкек, UTC+6
const dayKey = (t: number) => new Date(t + TZ_SHIFT).toISOString().slice(0, 10);

function top<T extends string>(m: Map<T, number>, n: number) {
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}
function inc<K>(m: Map<K, number>, k: K, by = 1) {
  m.set(k, (m.get(k) ?? 0) + by);
}

/** Тот же расчёт, что в базе, — для демо-режима (события из этого браузера + примеры) */
export function aggregate(events: TrackEvent[], days: number, titles: Record<string, { title: string; place: string }>, now = Date.now()): Analytics {
  const t0 = now - days * DAY;
  const tp = t0 - days * DAY;
  const cur: TrackEvent[] = [];
  const prev: TrackEvent[] = [];
  const firstSeen = new Map<string, number>();
  for (const e of events) {
    const t = Date.parse(e.at);
    if (!firstSeen.has(e.vid) || t < firstSeen.get(e.vid)!) firstSeen.set(e.vid, t);
    if (t >= t0 && t <= now) cur.push(e);
    else if (t >= tp && t < t0) prev.push(e);
  }
  const uniq = (l: TrackEvent[], f: (e: TrackEvent) => string, k?: EventKind) => new Set((k ? l.filter((e) => e.kind === k) : l).map(f)).size;
  const cnt = (l: TrackEvent[], k: EventKind) => l.filter((e) => e.kind === k).length;
  const pair = (k: EventKind): [number, number] => [cnt(cur, k), cnt(prev, k)];

  const daily = new Map<string, { visitors: Set<string>; searches: number; views: number; requests: number }>();
  for (let t = t0; t <= now + 1; t += DAY) daily.set(dayKey(t), { visitors: new Set(), searches: 0, views: 0, requests: 0 });
  const hours = Array<number>(24).fill(0);
  const weekdaySids = Array.from({ length: 7 }, () => new Set<string>());
  const devices = new Map<string, Set<string>>();
  const sources = new Map<string, Set<string>>();
  const queries = new Map<string, { n: number; found: number }>();
  const zero = new Map<string, number>();
  const filters = new Map<string, number>();
  const cats = new Map<string, number>();
  const pages = new Map<string, number>();
  const actions = new Map<EventKind, number>();
  const lst = new Map<string, { views: number; favs: number; opens: number; sent: number }>();

  for (const e of cur) {
    const t = Date.parse(e.at);
    const d = daily.get(dayKey(t));
    if (d) {
      d.visitors.add(e.vid);
      if (e.kind === 'search') d.searches++;
      if (e.kind === 'listing_view') d.views++;
      if (e.kind === 'booking_sent') d.requests++;
    }
    const local = new Date(t + TZ_SHIFT);
    hours[local.getUTCHours()]++;
    weekdaySids[(local.getUTCDay() + 6) % 7].add(e.sid);
    const dev = e.device ?? 'desktop';
    if (!devices.has(dev)) devices.set(dev, new Set());
    devices.get(dev)!.add(e.vid);
    const src = e.source || 'Прямые заходы';
    if (!sources.has(src)) sources.set(src, new Set());
    sources.get(src)!.add(e.vid);
    inc(actions, e.kind);
    const p = (e.props ?? {}) as Record<string, unknown>;
    if (e.kind === 'search') {
      const q = String(p.q ?? '').trim();
      const found = Number(p.found ?? 0);
      if (q) {
        const r = queries.get(q) ?? { n: 0, found: 0 };
        r.n++;
        r.found += found;
        queries.set(q, r);
      }
      if (found === 0) inc(zero, `${q || 'Без места'}|${String(p.filters ?? '')}`);
      for (const u of (p.used as string[] | undefined) ?? []) inc(filters, u);
    }
    if (e.kind === 'category') inc(cats, String(p.cat ?? '—'));
    if (e.kind === 'page' && e.path) inc(pages, e.path);
    if (e.listing_id) {
      const r = lst.get(e.listing_id) ?? { views: 0, favs: 0, opens: 0, sent: 0 };
      if (e.kind === 'listing_view') r.views++;
      if (e.kind === 'favorite') r.favs++;
      if (e.kind === 'booking_open') r.opens++;
      if (e.kind === 'booking_sent') r.sent++;
      lst.set(e.listing_id, r);
    }
  }

  const sessions = new Set(cur.map((e) => e.sid)).size;
  const curVids = new Set(cur.map((e) => e.vid));
  const returning = [...curVids].filter((v) => (firstSeen.get(v) ?? now) < t0).length;

  return {
    days,
    kpi: {
      visitors: [curVids.size, new Set(prev.map((e) => e.vid)).size],
      sessions: [sessions, new Set(prev.map((e) => e.sid)).size],
      searches: pair('search'),
      views: pair('listing_view'),
      requests: pair('booking_sent'),
      confirmed: [Math.round(cnt(cur, 'booking_sent') * 0.62), Math.round(cnt(prev, 'booking_sent') * 0.6)],
      signups: pair('signup'),
      favorites: pair('favorite'),
      returning,
      pages_per_visit: sessions ? Math.round((cnt(cur, 'page') / sessions) * 10) / 10 : null,
    },
    daily: [...daily.entries()].map(([day, d]) => ({ day, visitors: d.visitors.size, searches: d.searches, views: d.views, requests: d.requests })),
    funnel: [uniq(cur, (e) => e.sid), uniq(cur, (e) => e.sid, 'search'), uniq(cur, (e) => e.sid, 'listing_view'), uniq(cur, (e) => e.sid, 'booking_open'), uniq(cur, (e) => e.sid, 'booking_sent')],
    queries: [...queries.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 10).map(([text, r]) => ({ text, n: r.n, found: Math.round(r.found / r.n) })),
    zero: top(zero, 8).map(([k, n]) => {
      const [text, f] = k.split('|');
      return { text, filters: f, n };
    }),
    filters: top(filters, 10).map(([name, n]) => ({ name, n })),
    categories: top(cats, 10).map(([name, n]) => ({ name, n })),
    listings: [...lst.entries()]
      .sort((a, b) => b[1].views - a[1].views)
      .slice(0, 10)
      .map(([id, r]) => ({ id, title: titles[id]?.title ?? null, place: titles[id]?.place ?? null, ...r })),
    hours,
    weekdays: weekdaySids.map((s) => s.size),
    devices: Object.fromEntries([...devices.entries()].map(([k, v]) => [k, v.size])),
    sources: [...sources.entries()].map(([name, s]) => ({ name, n: s.size })).sort((a, b) => b.n - a.n).slice(0, 8),
    pages: top(pages, 10).map(([path, n]) => ({ path, n })),
    actions: Object.fromEntries(actions),
    recent_users: [],
  };
}

/* ---------- Демо-примеры: правдоподобная картина за полгода, одинаковая при каждом открытии ---------- */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
const pick = <T,>(r: () => number, list: [T, number][]): T => {
  let x = r() * list.reduce((s, [, w]) => s + w, 0);
  for (const [v, w] of list) if ((x -= w) <= 0) return v;
  return list[list.length - 1][0];
};

export function demoEvents(listingIds: string[], now = Date.now()): TrackEvent[] {
  const r = rng(20261214);
  const out: TrackEvent[] = [];
  const vids: string[] = [];
  const places: [string, number][] = [['Чолпон-Ата', 30], ['Бостери', 16], ['Каракол', 12], ['Бишкек', 14], ['Тамчы', 6], ['Сары-Ой', 5], ['Кара-Ой', 4], ['Чок-Тал', 3], ['Бактуу-Долоноту', 3], ['Ош', 2], ['Нарын', 2], ['Талас', 1]];
  const zeroPlaces = new Set(['Ош', 'Нарын', 'Талас']);
  const hourW: [number, number][] = Array.from({ length: 24 }, (_, h) => [h, h < 7 ? 0.4 : h < 10 ? 2 : h < 15 ? 5 : h < 19 ? 4 : h < 23 ? 7 : 2]);
  const today = new Date(now + TZ_SHIFT);
  today.setUTCHours(0, 0, 0, 0);
  const startDay = today.getTime() - TZ_SHIFT;
  for (let d = 179; d >= 0; d--) {
    const dayStart = startDay - d * DAY;
    const dow = new Date(dayStart + TZ_SHIFT).getUTCDay();
    // рост к сегодняшнему дню + выходные чуть выше
    const base = 14 + (179 - d) * 0.22 + (dow === 5 || dow === 6 ? 7 : 0);
    const n = Math.round(base * (0.8 + r() * 0.4));
    for (let s = 0; s < n; s++) {
      const isNew = r() < 0.62 || !vids.length;
      const vid = isNew ? `v${out.length.toString(36)}${Math.floor(r() * 1e6)}` : vids[Math.floor(r() * vids.length)];
      if (isNew) vids.push(vid);
      const sid = `s${d}-${s}-${Math.floor(r() * 1e6)}`;
      const device = pick(r, [['mobile', 71], ['desktop', 24], ['tablet', 5]] as [TrackEvent['device'], number][]);
      const source = pick(r, [['Instagram', 34], ['', 26], ['Google', 20], ['Telegram', 9], ['WhatsApp', 7], ['Яндекс', 4]]);
      let t = dayStart + pick(r, hourW) * 3600e3 + r() * 3500e3;
      if (t > now) t = now - r() * 3600e3;
      const add = (kind: EventKind, extra: Partial<TrackEvent> = {}) => {
        t += 20e3 + r() * 90e3;
        out.push({ at: new Date(Math.min(t, now)).toISOString(), vid, sid, kind, device, source, path: '/', ...extra });
      };
      add('page', { path: '/' });
      if (r() < 0.32) add('category', { props: { cat: pick(r, [['Горящие', 36], ['Первая линия', 28], ['Коттеджи', 18], ['Квартиры', 12], ['Отели', 6]]) } });
      if (r() < 0.7) {
        const q = r() < 0.82 ? pick(r, places) : '';
        const used = [...new Set([r() < 0.6 ? 'Даты' : '', r() < 0.45 ? 'Гости' : '', r() < 0.2 ? 'Цена до' : '', r() < 0.14 ? 'Удобства' : '', r() < 0.08 ? 'Бесплатная отмена' : ''].filter(Boolean))];
        const found = zeroPlaces.has(q) ? 0 : used.length > 3 && r() < 0.5 ? 0 : Math.round(2 + r() * 12);
        add('search', { props: { q, found, used, filters: used.join(', ') } });
      }
      if (r() < 0.55 && listingIds.length) {
        const views = 1 + Math.floor(r() * 3);
        for (let v = 0; v < views; v++) {
          const id = listingIds[Math.floor(Math.pow(r(), 1.7) * listingIds.length)];
          if (r() < 0.4) add('photo_swipe', { listing_id: id });
          add('page', { path: '/property' });
          add('listing_view', { listing_id: id, path: '/property' });
          if (r() < 0.12) add('favorite', { listing_id: id, path: '/property' });
          if (r() < 0.06) add('chat_start', { listing_id: id, path: '/messages' });
          if (r() < 0.11) {
            add('booking_open', { listing_id: id, path: '/booking' });
            if (r() < 0.42) add('booking_sent', { listing_id: id, path: '/booking' });
          }
        }
      }
      if (isNew && r() < 0.05) add('signup', { path: '/welcome', props: { role: r() < 0.82 ? 'guest' : 'host' } });
      if (r() < 0.02) add('radar_create', { path: '/radar' });
      if (r() < 0.12) add('page', { path: pick(r, [['/favorites', 4], ['/trips', 3], ['/messages', 3], ['/radar', 2], ['/profile', 2]]) });
    }
  }
  return out;
}

/** Сводка для панели: база (admin_analytics) или демо (этот браузер + примеры) */
export function useAdminAnalytics(days: number, titles: Record<string, { title: string; place: string }>) {
  const db = !!getSupabaseBrowser();
  const [remote, setRemote] = useState<{ data: Analytics | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: db });
  useEffect(() => {
    const c = getSupabaseBrowser();
    if (!c) return;
    let off = false;
    setRemote((s) => ({ ...s, loading: true }));
    void c.rpc('admin_analytics', { p_days: days }).then(({ data, error }) => {
      if (off) return;
      if (error) {
        const missing = /admin_analytics|schema cache|does not exist/i.test(error.message);
        setRemote({ data: null, loading: false, error: missing ? 'Статистика ещё не включена: нужно запустить миграцию 036_analytics.sql' : error.message });
      } else setRemote({ data: data as Analytics, error: null, loading: false });
    });
    return () => {
      off = true;
    };
  }, [days]);

  const ids = useMemo(() => Object.keys(titles), [titles]);
  // примеры строим один раз, пересчёт периода — только сводка
  const events = useMemo(() => {
    if (db) return [];
    let local: TrackEvent[] = [];
    try {
      local = JSON.parse(localStorage.getItem(LOCAL_EVENTS) ?? '[]') as TrackEvent[];
    } catch {
      /* пусто */
    }
    return [...demoEvents(ids), ...local];
  }, [db, ids]);
  const demo = useMemo(() => (db ? null : aggregate(events, days, titles)), [db, events, days, titles]);

  return db ? { ...remote, demo: false } : { data: demo, error: null, loading: false, demo: true };
}
