'use client';

import { getSupabaseBrowser } from './supabase/client';

/**
 * Сбор обезличенной статистики для панели администратора (миграция 036_analytics).
 * Не пишем имён, почты и телефонов: только случайный номер браузера (vid), номер визита (sid),
 * устройство, источник перехода и что сделали. Демо без базы — копим в этом браузере.
 */
export type EventKind =
  | 'page'
  | 'search'
  | 'category'
  | 'listing_view'
  | 'photo_swipe'
  | 'favorite'
  | 'booking_open'
  | 'booking_sent'
  | 'chat_start'
  | 'ad_click'
  | 'coupon_open'
  | 'signup'
  | 'radar_create';

export interface TrackEvent {
  at: string;
  vid: string;
  sid: string;
  user_id?: string | null;
  kind: EventKind;
  path?: string;
  listing_id?: string | null;
  props?: Record<string, unknown>;
  device?: 'mobile' | 'tablet' | 'desktop';
  source?: string;
}

export const LOCAL_EVENTS = 'uplace-events-v1';
/** В этом браузере входил администратор — его визиты не считаем (и после выхода из аккаунта) */
export const STAFF_KEY = 'uplace-staff';
export const isStaffBrowser = () => {
  try {
    return localStorage.getItem(STAFF_KEY) === '1';
  } catch {
    return false;
  }
};
const VID = 'uplace-vid';
const SID = 'uplace-sid';
/** Визит заканчивается после 30 минут тишины */
const IDLE = 30 * 60 * 1000;

const rnd = () => (crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/-/g, '').slice(0, 24);

function visitor(): string {
  let v = localStorage.getItem(VID);
  if (!v) {
    v = rnd();
    localStorage.setItem(VID, v);
  }
  return v;
}

/** Откуда пришли: метка utm_source или сайт-источник; свои переходы не считаем */
function detectSource(): string {
  try {
    const utm = new URLSearchParams(location.search).get('utm_source');
    if (utm) return utm.toLowerCase().slice(0, 40);
    if (!document.referrer) return '';
    const host = new URL(document.referrer).hostname.replace(/^www\./, '');
    if (host === location.hostname) return '';
    const known: [RegExp, string][] = [
      [/instagram|ig\.me/, 'Instagram'],
      [/google\./, 'Google'],
      [/yandex\./, 'Яндекс'],
      [/t\.me|telegram/, 'Telegram'],
      [/whatsapp|wa\.me/, 'WhatsApp'],
      [/facebook|fb\.com/, 'Facebook'],
      [/tiktok/, 'TikTok'],
      [/vk\.com/, 'ВКонтакте'],
    ];
    return known.find(([re]) => re.test(host))?.[1] ?? host.slice(0, 40);
  } catch {
    return '';
  }
}

function session(): { sid: string; source: string } {
  const now = Date.now();
  try {
    const s = JSON.parse(sessionStorage.getItem(SID) ?? 'null') as { sid: string; source: string; last: number } | null;
    if (s && now - s.last < IDLE) {
      s.last = now;
      sessionStorage.setItem(SID, JSON.stringify(s));
      return s;
    }
  } catch {
    /* начнём новый визит */
  }
  const s = { sid: rnd(), source: detectSource(), last: now };
  sessionStorage.setItem(SID, JSON.stringify(s));
  return s;
}

function device(): 'mobile' | 'tablet' | 'desktop' {
  const w = Math.min(window.screen?.width ?? innerWidth, innerWidth);
  if (w < 640) return 'mobile';
  if (w < 1024 && matchMedia('(pointer: coarse)').matches) return 'tablet';
  return 'desktop';
}

/** Записать событие. Никогда не мешает работе сайта: ошибки глотаем */
export function track(kind: EventKind, opts: { listingId?: string | null; props?: Record<string, unknown>; path?: string } = {}) {
  try {
    if (typeof window === 'undefined') return;
    const path = (opts.path ?? location.pathname).slice(0, 200);
    // действия в админке не считаем — это не посетители
    if (path.startsWith('/admin') || isStaffBrowser()) return;
    const { sid, source } = session();
    const ev: TrackEvent = {
      at: new Date().toISOString(),
      vid: visitor(),
      sid,
      kind,
      path,
      listing_id: opts.listingId ?? null,
      props: opts.props ?? {},
      device: device(),
      source,
    };
    const c = getSupabaseBrowser();
    if (c) {
      // user_id база ставит сама (auth.uid()); время — тоже база
      const { at: _at, user_id: _u, ...row } = ev;
      void c.from('events').insert(row).then(() => undefined, () => undefined);
      return;
    }
    const list = JSON.parse(localStorage.getItem(LOCAL_EVENTS) ?? '[]') as TrackEvent[];
    list.push(ev);
    localStorage.setItem(LOCAL_EVENTS, JSON.stringify(list.slice(-4000)));
  } catch {
    /* статистика необязательна */
  }
}

/** Поиск: пишем не на каждое нажатие, а когда человек остановился (1,5 с) */
let searchTimer: ReturnType<typeof setTimeout> | undefined;
let lastSearch = '';
export function trackSearch(props: { q: string; found: number; used: string[]; filters: string }) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const key = JSON.stringify(props);
    if (key === lastSearch) return;
    lastSearch = key;
    track('search', { props });
  }, 1500);
}
