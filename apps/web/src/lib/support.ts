'use client';

import { useCallback, useEffect, useState } from 'react';
import type { IconName } from '@/components/Icon';
import type { Tone } from '@/components/PageTitle';
import { dbOn, sb } from './db';
import { useAuth } from './auth';

/**
 * Поддержка: обращения (тикеты) с перепиской.
 * Боевая версия — таблицы support_tickets / support_messages и функции support_* (миграция 038),
 * скриншоты — закрытое хранилище support-files. Демо без базы — всё в этом браузере.
 */

export type TicketTopic = 'booking' | 'listing' | 'payment' | 'account' | 'bug' | 'complaint' | 'idea' | 'other';
export type TicketStatus = 'new' | 'progress' | 'waiting' | 'closed';

export interface Ticket {
  id: string;
  no: number;
  userId: string;
  topic: TicketTopic;
  subject: string;
  status: TicketStatus;
  priority: 'normal' | 'high';
  listingId: string | null;
  bookingId: string | null;
  meta: TicketMeta;
  userUnread: boolean;
  staffUnread: boolean;
  lastPreview: string;
  lastFromStaff: boolean;
  rating: number | null;
  ratingComment: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}

export interface TicketMeta {
  role?: string;
  device?: string;
  from?: string;
  ua?: string;
  /** Демо: имя автора (в базе берём из профиля) */
  name?: string;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  authorId: string | null;
  fromStaff: boolean;
  internal: boolean;
  body: string;
  /** Пути в хранилище (база) или data:-адреса (демо) */
  files: string[];
  createdAt: string;
}

export const TOPICS: { id: TicketTopic; label: string; hint: string; icon: IconName; tone: Tone }[] = [
  { id: 'booking', label: 'Бронирование', hint: 'Запрос, заезд, отмена', icon: 'calendar', tone: 'teal' },
  { id: 'listing', label: 'Объявление', hint: 'Размещение, проверка, фото', icon: 'home', tone: 'sand' },
  { id: 'payment', label: 'Оплата и баллы', hint: 'Подписки, баллы, споры', icon: 'card', tone: 'violet' },
  { id: 'account', label: 'Аккаунт и вход', hint: 'Вход, профиль, уведомления', icon: 'user', tone: 'teal' },
  { id: 'bug', label: 'Что-то не работает', hint: 'Ошибка на сайте или в приложении', icon: 'smartphone', tone: 'coral' },
  { id: 'complaint', label: 'Жалоба', hint: 'На хозяина, гостя или объявление', icon: 'shield', tone: 'coral' },
  { id: 'idea', label: 'Идея', hint: 'Как сделать Uplace лучше', icon: 'sparkle', tone: 'sand' },
  { id: 'other', label: 'Другое', hint: 'Любой другой вопрос', icon: 'help', tone: 'violet' },
];
export const topicOf = (id: TicketTopic) => TOPICS.find((t) => t.id === id) ?? TOPICS[TOPICS.length - 1];

/** Подписи статусов: пользователю и поддержке — по-разному */
export const STATUS_USER: Record<TicketStatus, { text: string; cls: string }> = {
  new: { text: 'Новое', cls: 'bg-sand-soft text-[#9A6A12] dark:text-[#E9C46A]' },
  progress: { text: 'В работе', cls: 'bg-[#EEEAFB] text-[#5B4BB7] dark:bg-[#26213F] dark:text-[#B4A8F5]' },
  waiting: { text: 'Ждём твоего ответа', cls: 'bg-teal-soft text-teal-text' },
  closed: { text: 'Решено', cls: 'bg-line text-muted' },
};
export const STATUS_STAFF: Record<TicketStatus, { text: string; cls: string }> = {
  new: { text: 'Новое', cls: 'bg-coral-soft text-coral-text' },
  progress: { text: 'В работе', cls: 'bg-sand-soft text-[#9A6A12] dark:text-[#E9C46A]' },
  waiting: { text: 'Ждём пользователя', cls: 'bg-teal-soft text-teal-text' },
  closed: { text: 'Решено', cls: 'bg-line text-muted' },
};

export const FILES_MAX = 3;
const DAY = 86_400_000;

/* ---------- Демо: хранилище браузера ---------- */

const KEY = 'uplace-support-v1';
const EVT = 'uplace-support';
type Demo = { tickets: Ticket[]; messages: TicketMessage[]; seq: number };

function readDemo(): Demo {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (d && Array.isArray(d.tickets)) return d as Demo;
  } catch {
    /* пусто */
  }
  return { tickets: [], messages: [], seq: 1000 };
}
function writeDemo(d: Demo) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    throw new Error('В браузере закончилось место — удалите старые обращения или фото');
  }
  window.dispatchEvent(new Event(EVT));
}
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/* ---------- База → объекты ---------- */

type Row = Record<string, unknown>;
const toTicket = (r: Row): Ticket => ({
  id: String(r.id),
  no: Number(r.no),
  userId: String(r.user_id),
  topic: r.topic as TicketTopic,
  subject: String(r.subject ?? ''),
  status: r.status as TicketStatus,
  priority: (r.priority as Ticket['priority']) ?? 'normal',
  listingId: (r.listing_id as string) ?? null,
  bookingId: (r.booking_id as string) ?? null,
  meta: (r.meta as TicketMeta) ?? {},
  userUnread: !!r.user_unread,
  staffUnread: !!r.staff_unread,
  lastPreview: String(r.last_preview ?? ''),
  lastFromStaff: !!r.last_from_staff,
  rating: (r.rating as number) ?? null,
  ratingComment: (r.rating_comment as string) ?? null,
  createdAt: String(r.created_at),
  updatedAt: String(r.updated_at),
  closedAt: (r.closed_at as string) ?? null,
});
const toMessage = (r: Row): TicketMessage => ({
  id: String(r.id),
  ticketId: String(r.ticket_id),
  authorId: (r.author_id as string) ?? null,
  fromStaff: !!r.from_staff,
  internal: !!r.internal,
  body: String(r.body ?? ''),
  files: (r.files as string[]) ?? [],
  createdAt: String(r.created_at),
});

/** Ошибка из базы → понятный текст */
function niceError(msg: string): string {
  if (/support_|does not exist|schema cache/i.test(msg)) return 'Поддержка ещё не включена в базе (миграция 038)';
  if (/Failed to fetch|network/i.test(msg)) return 'Нет связи. Проверьте интернет и попробуйте ещё раз';
  return msg;
}

/* ---------- Списки ---------- */

/**
 * Обращения. scope 'mine' — свои (страница /support), 'all' — все (админка; база пускает только администратора).
 * Обновляются сами: Realtime в базе, событие хранилища в демо.
 */
export function useTickets(scope: 'mine' | 'all') {
  const { profile, signedIn } = useAuth();
  const me = profile?.id ?? null;
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!signedIn || !me) {
      setTickets([]);
      setReady(true);
      return;
    }
    if (!dbOn()) {
      const all = readDemo().tickets;
      setTickets((scope === 'mine' ? all.filter((t) => t.userId === me) : all).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      setReady(true);
      return;
    }
    const c = sb()!;
    let q = c.from('support_tickets').select('*').order('updated_at', { ascending: false }).limit(500);
    if (scope === 'mine') q = q.eq('user_id', me);
    const { data, error: e } = await q;
    setError(e ? niceError(e.message) : null);
    setTickets(((data ?? []) as Row[]).map(toTicket));
    setReady(true);
  }, [scope, me, signedIn]);

  useEffect(() => {
    void load();
    if (!dbOn()) {
      const on = () => void load();
      window.addEventListener(EVT, on);
      const onStorage = (e: StorageEvent) => e.key === KEY && on();
      window.addEventListener('storage', onStorage);
      return () => {
        window.removeEventListener(EVT, on);
        window.removeEventListener('storage', onStorage);
      };
    }
    const c = sb();
    if (!c || !me) return;
    const ch = c
      .channel(`support-tickets-${scope}-${me}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, () => void load())
      .subscribe();
    return () => {
      void c.removeChannel(ch);
    };
  }, [load, scope, me]);

  return { tickets, ready, error, reload: load };
}

/** Переписка одного обращения. Заметки поддержки видит только staff (в базе это же решает RLS) */
export function useThread(ticketId: string | null, side: 'user' | 'staff' = 'user') {
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    if (!ticketId) {
      setMessages([]);
      setReady(true);
      return;
    }
    if (!dbOn()) {
      setMessages(readDemo().messages.filter((m) => m.ticketId === ticketId && (side === 'staff' || !m.internal)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
      setReady(true);
      return;
    }
    const { data } = await sb()!.from('support_messages').select('*').eq('ticket_id', ticketId).order('created_at').limit(1000);
    setMessages(((data ?? []) as Row[]).map(toMessage).filter((m) => side === 'staff' || !m.internal));
    setReady(true);
  }, [ticketId, side]);

  useEffect(() => {
    setReady(false);
    void load();
    if (!dbOn()) {
      const on = () => void load();
      window.addEventListener(EVT, on);
      return () => window.removeEventListener(EVT, on);
    }
    const c = sb();
    if (!c || !ticketId) return;
    const ch = c
      .channel(`support-thread-${ticketId}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages', filter: `ticket_id=eq.${ticketId}` }, () => void load())
      .subscribe();
    return () => {
      void c.removeChannel(ch);
    };
  }, [load, ticketId]);

  return { messages, ready, reload: load };
}

/* ---------- Действия ---------- */

/** Сжать скриншот: в базу — до 1600 px, в демо (localStorage мал) — до 900 px */
async function shrink(file: File, side: number, q: number): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round(bmp.width * k);
  cv.height = Math.round(bmp.height * k);
  cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height);
  bmp.close?.();
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('Не удалось прочитать фото'))), 'image/jpeg', q));
}
const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });

/** Загрузить скриншоты в папку владельца обращения → пути */
async function uploadFiles(files: File[], ownerId: string): Promise<string[]> {
  if (!files.length) return [];
  if (!dbOn()) return Promise.all(files.map(async (f) => blobToDataUrl(await shrink(f, 900, 0.7))));
  const c = sb()!;
  return Promise.all(
    files.map(async (f) => {
      const path = `${ownerId}/${uid()}.jpg`;
      const { error } = await c.storage.from('support-files').upload(path, await shrink(f, 1600, 0.82), { contentType: 'image/jpeg', upsert: false });
      if (error) throw new Error(niceError(error.message));
      return path;
    }),
  );
}

/** Ссылка на скриншот: data: — как есть, путь — временная ссылка на час */
const urlCache = new Map<string, { url: string; until: number }>();
export async function fileUrl(path: string): Promise<string | null> {
  if (path.startsWith('data:') || path.startsWith('http')) return path;
  const hit = urlCache.get(path);
  if (hit && hit.until > Date.now()) return hit.url;
  const { data } = (await sb()?.storage.from('support-files').createSignedUrl(path, 3600)) ?? {};
  if (!data?.signedUrl) return null;
  urlCache.set(path, { url: data.signedUrl, until: Date.now() + 3_300_000 });
  return data.signedUrl;
}

/** Техданные для поддержки: роль, устройство, откуда пришёл */
export function collectMeta(role: string | undefined, from: string | null): TicketMeta {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const os = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'другое';
  const br = /Edg\//.test(ua) ? 'Edge' : /YaBrowser/.test(ua) ? 'Яндекс' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : 'браузер';
  const app = typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches ? ' · приложение' : '';
  return { role, device: `${os} · ${br}${app}`, from: from ?? undefined, ua: ua.slice(0, 300) };
}

export async function createTicket(input: {
  me: string;
  name: string;
  topic: TicketTopic;
  subject: string;
  body: string;
  files: File[];
  listingId?: string | null;
  bookingId?: string | null;
  meta: TicketMeta;
}): Promise<{ id: string; no: number }> {
  const files = await uploadFiles(input.files, input.me);
  if (!dbOn()) {
    const d = readDemo();
    const now = new Date().toISOString();
    const t: Ticket = {
      id: uid(),
      no: ++d.seq,
      userId: input.me,
      topic: input.topic,
      subject: input.subject.trim(),
      status: 'new',
      priority: input.topic === 'complaint' ? 'high' : 'normal',
      listingId: input.listingId ?? null,
      bookingId: input.bookingId ?? null,
      meta: { ...input.meta, name: input.name },
      userUnread: false,
      staffUnread: true,
      lastPreview: input.body.trim().slice(0, 160),
      lastFromStaff: false,
      rating: null,
      ratingComment: null,
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    };
    d.tickets.unshift(t);
    d.messages.push({ id: uid(), ticketId: t.id, authorId: input.me, fromStaff: false, internal: false, body: input.body.trim(), files, createdAt: now });
    writeDemo(d);
    return { id: t.id, no: t.no };
  }
  const { data, error } = await sb()!.rpc('support_create', {
    p_topic: input.topic,
    p_subject: input.subject.trim(),
    p_body: input.body.trim(),
    p_files: files,
    p_listing: input.listingId ?? null,
    p_booking: input.bookingId ?? null,
    p_meta: input.meta,
  });
  if (error) throw new Error(niceError(error.message));
  return data as { id: string; no: number };
}

/** Сообщение в обращение. staff — ответ поддержки; internal — заметка для своих */
export async function sendTicketMessage(t: Ticket, me: string, body: string, files: File[], opts: { staff?: boolean; internal?: boolean } = {}) {
  const paths = await uploadFiles(files, t.userId);
  if (!dbOn()) {
    const d = readDemo();
    const now = new Date().toISOString();
    const staff = !!opts.staff;
    const internal = staff && !!opts.internal;
    d.messages.push({ id: uid(), ticketId: t.id, authorId: me, fromStaff: staff, internal, body: body.trim(), files: paths, createdAt: now });
    d.tickets = d.tickets.map((x) => {
      if (x.id !== t.id) return x;
      if (internal) return { ...x, updatedAt: now };
      return {
        ...x,
        status: staff ? 'waiting' : x.status === 'new' ? 'new' : 'progress',
        closedAt: null,
        userUnread: staff,
        staffUnread: !staff,
        lastFromStaff: staff,
        lastPreview: (body.trim() || '📎 Фото').slice(0, 160),
        updatedAt: now,
      };
    });
    writeDemo(d);
    return;
  }
  const { error } = await sb()!.rpc('support_send', { p_ticket: t.id, p_body: body.trim(), p_files: paths, p_internal: !!opts.internal });
  if (error) throw new Error(niceError(error.message));
}

/** Статус, срочность, оценка */
export async function updateTicket(t: Ticket, patch: { status?: TicketStatus; priority?: Ticket['priority']; rating?: number; comment?: string; staff?: boolean }) {
  if (!dbOn()) {
    const d = readDemo();
    const now = new Date().toISOString();
    d.tickets = d.tickets.map((x) => {
      if (x.id !== t.id) return x;
      const n = { ...x };
      if (patch.status) {
        n.status = patch.status;
        n.closedAt = patch.status === 'closed' ? now : null;
        n.updatedAt = now;
        n.staffUnread = patch.status === 'closed' ? false : patch.staff ? n.staffUnread : true;
      }
      if (patch.priority) n.priority = patch.priority;
      if (patch.rating) {
        n.rating = patch.rating;
        n.ratingComment = patch.comment?.trim() || null;
      }
      return n;
    });
    writeDemo(d);
    return;
  }
  const { error } = await sb()!.rpc('support_set', {
    p_ticket: t.id,
    p_status: patch.status ?? null,
    p_priority: patch.priority ?? null,
    p_rating: patch.rating ?? null,
    p_comment: patch.comment ?? null,
  });
  if (error) throw new Error(niceError(error.message));
}

/** Отметить прочитанным (своей стороной) */
export async function markTicketRead(t: Ticket, side: 'user' | 'staff') {
  if ((side === 'user' && !t.userUnread) || (side === 'staff' && !t.staffUnread)) return;
  if (!dbOn()) {
    const d = readDemo();
    d.tickets = d.tickets.map((x) => (x.id === t.id ? { ...x, [side === 'user' ? 'userUnread' : 'staffUnread']: false } : x));
    writeDemo(d);
    return;
  }
  await sb()!.rpc('support_read', { p_ticket: t.id });
}

/* ---------- Вспомогательное ---------- */

/** «только что», «12 мин», «вчера», «3 дек» */
export function ago(iso: string): string {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  if (diff < 60_000) return 'только что';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} мин`;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (d >= today) return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  if (d.getTime() >= today.getTime() - DAY) return 'вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
}

/** Без ответа поддержки дольше суток */
export const overdue = (t: Ticket) => (t.status === 'new' || t.status === 'progress') && !t.lastFromStaff && Date.now() - new Date(t.updatedAt).getTime() > DAY;

/** Шаблоны ответов поддержки */
export const REPLY_TEMPLATES: { label: string; text: string }[] = [
  { label: 'Приветствие', text: 'Здравствуйте! Спасибо, что написали. Уже разбираемся.' },
  { label: 'Нужны подробности', text: 'Расскажите, пожалуйста, подробнее: что вы делали и что увидели? Если можно — приложите скриншот.' },
  { label: 'Бронь у хозяина', text: 'Бронь подтверждает хозяин после переписки в чате. Если он не отвечает больше суток — напишите сюда, мы с ним свяжемся.' },
  { label: 'Оплата напрямую', text: 'Uplace не берёт комиссию: оплата идёт напрямую хозяину. Никогда не переводите предоплату до подтверждения брони.' },
  { label: 'Исправили', text: 'Исправили! Обновите страницу и попробуйте ещё раз. Если что-то не так — просто ответьте на это сообщение.' },
  { label: 'Решено?', text: 'Получилось разобраться? Если вопрос решён, нажмите «Вопрос решён» — и, если не сложно, оцените нашу помощь.' },
];
