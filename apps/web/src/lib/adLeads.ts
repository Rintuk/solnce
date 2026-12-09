'use client';

import { useCallback, useEffect, useState } from 'react';
import { sb } from '@/lib/db';

/** Заявка рекламодателя со страницы /business */
export interface AdLead {
  id: string;
  name: string;
  business: string;
  contact: string;
  kind: AdLeadKind;
  message: string;
  status: 'new' | 'done';
  createdAt: string;
}

export type AdLeadKind = 'banner' | 'hot' | 'coupon' | 'resort' | 'other';

export const AD_LEAD_KINDS: { id: AdLeadKind; label: string }[] = [
  { id: 'banner', label: 'Баннер на главной' },
  { id: 'hot', label: 'Спонсор подборки' },
  { id: 'coupon', label: 'Купоны для гостей' },
  { id: 'resort', label: 'Пансионат или отель' },
  { id: 'other', label: 'Другое' },
];

/** Без базы (демо) — заявки в браузере */
const LOCAL_KEY = 'solnce-ad-leads-v1';
const readLocal = (): AdLead[] => {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as AdLead[];
  } catch {
    return [];
  }
};

type NewLead = Pick<AdLead, 'name' | 'business' | 'contact' | 'kind' | 'message'>;

export async function sendAdLead(l: NewLead): Promise<{ error?: string }> {
  const lead = { name: l.name.trim(), business: l.business.trim(), contact: l.contact.trim(), kind: l.kind, message: l.message.trim() };
  const c = sb();
  if (!c) {
    const all = readLocal();
    all.unshift({ ...lead, id: `lead-${Date.now().toString(36)}`, status: 'new', createdAt: new Date().toISOString() });
    localStorage.setItem(LOCAL_KEY, JSON.stringify(all.slice(0, 200)));
    return {};
  }
  const { error } = await c.from('ad_leads').insert(lead);
  if (!error) return {};
  if (/Слишком много|уже отправлена/.test(error.message)) return { error: error.message };
  return { error: 'Не получилось отправить. Попробуйте ещё раз или напишите нам.' };
}

type Row = { id: string; name: string; business: string; contact: string; kind: AdLeadKind; message: string; status: 'new' | 'done'; created_at: string };

/** Для администратора: все заявки, новые сверху */
export function useAdLeads() {
  const [leads, setLeads] = useState<AdLead[]>([]);
  const [ready, setReady] = useState(false);
  const load = useCallback(async () => {
    const c = sb();
    if (!c) {
      setLeads(readLocal());
      setReady(true);
      return;
    }
    const { data } = await c.from('ad_leads').select('*').order('created_at', { ascending: false }).limit(500);
    setLeads(((data ?? []) as Row[]).map((r) => ({ id: r.id, name: r.name, business: r.business, contact: r.contact, kind: r.kind, message: r.message, status: r.status, createdAt: r.created_at })));
    setReady(true);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const setStatus = useCallback(
    async (id: string, status: AdLead['status']) => {
      setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, status } : l)));
      const c = sb();
      if (!c) {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(readLocal().map((l) => (l.id === id ? { ...l, status } : l))));
        return;
      }
      const { error } = await c.from('ad_leads').update({ status }).eq('id', id);
      if (error) void load();
    },
    [load],
  );
  return { leads, ready, setStatus };
}
