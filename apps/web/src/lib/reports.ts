'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { dbOn, fetchNames, sb } from './db';

/**
 * Жалобы гостей на объявления. Разбирает администратор (Объявления → «Жалобы»).
 * Демо: хранятся в этом браузере; после Supabase — таблица reports (миграция 005).
 */
export interface Report {
  id: string;
  propertyId: string;
  reason: ReportReason;
  /** Подробности своими словами (необязательно) */
  text: string;
  /** Кто пожаловался: почта или @telegram — гостю и хозяину не показывается */
  reporterKey: string;
  reporterName: string;
  createdAt: string;
  /** open — ждёт решения; resolved — объявление снято; dismissed — нарушений нет */
  status: 'open' | 'resolved' | 'dismissed';
  closedAt?: string;
}

export type ReportReason = 'fake' | 'photos' | 'place' | 'price' | 'contacts' | 'rude' | 'other';

export const REPORT_REASONS: { id: ReportReason; label: string }[] = [
  { id: 'fake', label: 'Похоже на обман' },
  { id: 'photos', label: 'Фото не соответствуют' },
  { id: 'place', label: 'Неверное место или адрес' },
  { id: 'price', label: 'Цена не та, что на сайте' },
  { id: 'contacts', label: 'Взяли предоплату и не выходят на связь' },
  { id: 'rude', label: 'Грубость, оскорбления' },
  { id: 'other', label: 'Другое' },
];

export const reasonLabel = (r: ReportReason) => REPORT_REASONS.find((x) => x.id === r)?.label ?? 'Другое';

const KEY = 'solnce-reports-v1';

function read(): Report[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? (list as Report[]) : [];
  } catch {
    return [];
  }
}

/** Жалобы + сохранение; изменения из соседней вкладки подхватываются */
type Row = { id: string; listing_id: string | null; reporter_id: string; reason: ReportReason; text: string; status: Report['status']; created_at: string; closed_at: string | null };

/** Боевая версия: гость видит свои жалобы, администратор — все (так решает база) */
async function loadDb(): Promise<Report[]> {
  const c = sb();
  if (!c) return [];
  const { data, error } = await c.from('reports').select('*').order('created_at', { ascending: false }).limit(2000);
  if (error) console.warn('[db] reports:', error.message);
  const rows = (data ?? []) as Row[];
  const names = await fetchNames(rows.map((r) => r.reporter_id));
  return rows.map((r) => ({
    id: r.id,
    propertyId: r.listing_id ?? '',
    reason: r.reason,
    text: r.text,
    reporterKey: r.reporter_id,
    reporterName: names[r.reporter_id] || 'Гость',
    createdAt: r.created_at,
    status: r.status,
    closedAt: r.closed_at ?? undefined,
  }));
}

export function useReports(): { reports: Report[]; ready: boolean; save: (next: Report[]) => void } {
  const [reports, setReports] = useState<Report[]>([]);
  const [ready, setReady] = useState(false);
  const current = useRef<Report[]>([]);
  current.current = reports;
  useEffect(() => {
    if (dbOn()) {
      let alive = true;
      void loadDb().then((r) => alive && (setReports(r), setReady(true)));
      return () => {
        alive = false;
      };
    }
    setReports(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => e.key === KEY && setReports(read());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const save = useCallback((next: Report[]) => {
    if (dbOn()) {
      const c = sb();
      const before = new Map(current.current.map((r) => [r.id, r]));
      setReports(next);
      for (const r of next) {
        const old = before.get(r.id);
        if (!old) void c?.from('reports').insert({ listing_id: r.propertyId, reason: r.reason, text: r.text }).then(({ error }) => error && console.warn('[db] жалоба:', error.message));
        else if (old.status !== r.status) void c?.from('reports').update({ status: r.status, closed_at: r.closedAt ?? new Date().toISOString() }).eq('id', r.id);
      }
      return;
    }
    setReports(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* хранилище недоступно */
    }
  }, []);
  return { reports, ready, save };
}

/** Закрыть все открытые жалобы на объявление */
export function closeReports(list: Report[], propertyId: string, status: 'resolved' | 'dismissed'): Report[] {
  const at = new Date().toISOString();
  return list.map((r) => (r.propertyId === propertyId && r.status === 'open' ? { ...r, status, closedAt: at } : r));
}
