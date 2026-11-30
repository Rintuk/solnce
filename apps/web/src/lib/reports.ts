'use client';

import { useCallback, useEffect, useState } from 'react';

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
export function useReports(): { reports: Report[]; ready: boolean; save: (next: Report[]) => void } {
  const [reports, setReports] = useState<Report[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReports(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => e.key === KEY && setReports(read());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const save = useCallback((next: Report[]) => {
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
