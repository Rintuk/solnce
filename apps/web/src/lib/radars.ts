'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { SearchFilters } from '@solnce/types';
import { amenities, categories, formatPrice, formatRange, plural, propertyTypes } from '@solnce/api-client';
import { sb } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { track } from './track';

/**
 * Радар: сохранённый поиск гостя. База сама проверяет новые объявления, освободившиеся даты
 * и снижение цены и присылает уведомление (и пуш, если приложение установлено).
 * Пока бесплатно, до 20 радаров. В демо без базы радары хранятся в браузере и не срабатывают.
 */
export interface Radar {
  id: string;
  title: string;
  filters: SearchFilters;
  active: boolean;
  /** Показывать запрос хозяевам рядом («Спрос рядом») — без имени и контактов */
  share_with_hosts?: boolean;
  created_at: string;
}

export const RADAR_LIMIT = 20;
/** Событие «радары изменились» — между частями страницы */
const RADARS_CHANGED = 'solnce-radars-changed';
const DEMO_KEY = 'solnce-radars-v1';

/** Только значимые поля поиска (пустые не храним) */
export function cleanFilters(f: SearchFilters): SearchFilters {
  const out: SearchFilters = {};
  if (f.query?.trim()) out.query = f.query.trim().slice(0, 80);
  if (f.category) out.category = f.category;
  if (f.priceMin != null) out.priceMin = f.priceMin;
  if (f.priceMax != null) out.priceMax = f.priceMax;
  if (f.types?.length) out.types = f.types;
  if (f.amenities?.length) out.amenities = f.amenities;
  if (f.freeCancellation) out.freeCancellation = true;
  if (f.guests) out.guests = f.guests;
  if (f.checkIn && f.checkOut && f.checkOut > f.checkIn) {
    out.checkIn = f.checkIn;
    out.checkOut = f.checkOut;
  }
  return out;
}

/** Есть ли что сохранять (пустой поиск — «всё подряд» — радаром не делаем) */
export const hasCriteria = (f: SearchFilters) => Object.keys(cleanFilters(f)).length > 0;

/** Короткое название радара: место и даты */
export function radarTitle(f: SearchFilters): string {
  const parts = [f.query?.trim() || 'Везде'];
  if (f.checkIn && f.checkOut) parts.push(formatRange(f.checkIn, f.checkOut));
  return parts.join(' · ');
}

/** Условия радара строками — для карточки */
export function radarDetails(f: SearchFilters): string[] {
  const out: string[] = [];
  if (f.guests) out.push(`${f.guests} ${plural(f.guests, ['гость', 'гостя', 'гостей'])}`);
  if (f.priceMax != null) out.push(`бюджет до ${formatPrice(f.priceMax)} в сутки`);
  else if (f.priceMin != null) out.push(`от ${formatPrice(f.priceMin)} в сутки`);
  if (f.category) out.push(categories.find((c) => c.id === f.category)?.label ?? '');
  if (f.types?.length) out.push(f.types.map((t) => propertyTypes.find((p) => p.id === t)?.label ?? t).join(', '));
  if (f.amenities?.length) out.push(f.amenities.map((a) => amenities.find((x) => x.id === a)?.label ?? a).join(', '));
  if (f.freeCancellation) out.push('бесплатная отмена');
  return out.filter(Boolean);
}

/**
 * Ключ радара — те же правила, что radar_key() в базе (миграция 021):
 * место без регистра, лишних пробелов и с ё=е, даты, гости, типы, удобства, категория, бесплатная отмена.
 * Бюджет в ключ не входит: тот же поиск с другим бюджетом — тот же радар.
 */
export function radarKey(f: SearchFilters): string {
  const q = (f.query ?? '').trim().replace(/\s+/g, ' ').toLowerCase().replace(/ё/g, 'е');
  return JSON.stringify({
    q: q || null,
    c: f.category ?? null,
    g: f.guests ?? null,
    ci: f.checkIn ?? null,
    co: f.checkOut ?? null,
    fc: !!f.freeCancellation,
    t: [...(f.types ?? [])].sort(),
    a: [...(f.amenities ?? [])].sort(),
  });
}

/** Уже есть радар с такими же условиями (бюджет не считается) */
export const findSameRadar = (items: Radar[], f: SearchFilters) => {
  const k = radarKey(cleanFilters(f));
  return items.find((r) => radarKey(r.filters) === k);
};

const today = () => new Date().toISOString().slice(0, 10);
/** Даты радара уже прошли — он больше не сработает */
export const radarExpired = (r: Radar) => !!r.filters.checkIn && r.filters.checkIn < today();

function readDemo(): Radar[] {
  try {
    const v = JSON.parse(localStorage.getItem(DEMO_KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function writeDemo(list: Radar[]) {
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify(list));
  } catch {
    /* без хранилища */
  }
}

export function useRadars() {
  const { signedIn, user } = useAuth();
  const uid = signedIn ? user?.id : undefined;
  const [items, setItems] = useState<Radar[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    const c = sb();
    if (!c) {
      setItems(readDemo());
      setReady(true);
      return;
    }
    if (!uid) {
      setItems([]);
      setReady(true);
      return;
    }
    const { data } = await c.from('radars').select('id, title, filters, active, share_with_hosts, created_at').order('created_at', { ascending: false });
    setItems((data ?? []) as Radar[]);
    setReady(true);
  }, [uid]);

  useEffect(() => {
    void load();
  }, [load]);

  // радары изменились в другом месте страницы (кнопка в поиске, страница «Мои радары») — обновляем значок в шапке и списки
  const self = useRef(Math.random());
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<number>).detail !== self.current) void load();
    };
    window.addEventListener(RADARS_CHANGED, on);
    return () => window.removeEventListener(RADARS_CHANGED, on);
  }, [load]);
  const changed = useCallback(() => window.dispatchEvent(new CustomEvent(RADARS_CHANGED, { detail: self.current })), []);

  const create = useCallback(
    async (f: SearchFilters): Promise<{ error?: string; notice?: string }> => {
      const filters = cleanFilters(f);
      if (!Object.keys(filters).length) return { error: 'Задайте место, даты или другие условия поиска' };
      // такой радар уже есть — копию не создаём: обновляем бюджет или включаем старый
      const same = findSameRadar(items, filters);
      if (same) {
        const budgetChanged = filters.priceMax != null && filters.priceMax !== same.filters.priceMax;
        if (!budgetChanged && same.active) return { error: 'Такой радар уже включён' };
        const patch: Partial<Radar> = { active: true, ...(budgetChanged ? { filters: { ...same.filters, priceMin: filters.priceMin, priceMax: filters.priceMax } } : {}) };
        if (patch.filters && patch.filters.priceMin == null) delete patch.filters.priceMin;
        const list = items.map((r) => (r.id === same.id ? { ...r, ...patch } : r));
        setItems(list);
        if (!sb()) writeDemo(list);
        else await sb()!.from('radars').update(patch).eq('id', same.id);
        changed();
        return { notice: budgetChanged ? 'Такой радар уже был — обновил в нём бюджет' : 'Такой радар уже был — включил его снова' };
      }
      if (items.length >= RADAR_LIMIT) return { error: `Не больше ${RADAR_LIMIT} радаров — удалите ненужные` };
      const title = radarTitle(filters);
      track('radar_create', { props: { filters: Object.keys(filters) } });
      const c = sb();
      if (!c) {
        const r: Radar = { id: `r-${Date.now().toString(36)}`, title, filters, active: true, created_at: new Date().toISOString() };
        const list = [r, ...items];
        setItems(list);
        writeDemo(list);
        changed();
        return {};
      }
      const { data, error } = await c.from('radars').insert({ title, filters }).select('id, title, filters, active, share_with_hosts, created_at').single();
      if (error || !data) {
        if (error?.code === '23505' || error?.message.includes('уже есть')) {
          void load(); // радар создан в другой вкладке — подтянем список
          return { error: 'Такой радар уже включён' };
        }
        return { error: error?.message.includes('20') ? `Не больше ${RADAR_LIMIT} радаров` : 'Не удалось включить радар' };
      }
      setItems((xs) => [data as Radar, ...xs]);
      changed();
      return {};
    },
    [items, load, changed],
  );

  const setActive = useCallback(async (id: string, active: boolean) => {
    setItems((xs) => {
      const list = xs.map((r) => (r.id === id ? { ...r, active } : r));
      if (!sb()) writeDemo(list);
      return list;
    });
    await sb()?.from('radars').update({ active }).eq('id', id);
    changed();
  }, [changed]);

  /** Желаемый бюджет в сутки, сом (null — без ограничения) */
  const setBudget = useCallback(
    async (id: string, budget: number | null) => {
      const r = items.find((x) => x.id === id);
      if (!r) return;
      const filters = { ...r.filters };
      if (budget && budget > 0) filters.priceMax = Math.round(budget);
      else delete filters.priceMax;
      if (filters.priceMin != null && filters.priceMax != null && filters.priceMin > filters.priceMax) delete filters.priceMin;
      const list = items.map((x) => (x.id === id ? { ...x, filters } : x));
      setItems(list);
      if (!sb()) writeDemo(list);
      else await sb()!.from('radars').update({ filters }).eq('id', id);
    },
    [items],
  );

  const setShare = useCallback(async (id: string, share_with_hosts: boolean) => {
    setItems((xs) => {
      const list = xs.map((r) => (r.id === id ? { ...r, share_with_hosts } : r));
      if (!sb()) writeDemo(list);
      return list;
    });
    await sb()?.from('radars').update({ share_with_hosts }).eq('id', id);
  }, []);

  const remove = useCallback(async (id: string) => {
    setItems((xs) => {
      const list = xs.filter((r) => r.id !== id);
      if (!sb()) writeDemo(list);
      return list;
    });
    await sb()?.from('radars').delete().eq('id', id);
    changed();
  }, [changed]);

  return { items, ready, create, setActive, setBudget, setShare, remove };
}
