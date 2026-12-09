import { getSupabaseBrowser } from './supabase/client';

/** Возраст и пол — по желанию, для подходящей рекламы партнёров (миграция 027) */
export type AgeRange = '18-24' | '25-29' | '30-34' | '35-44' | '45-54' | '55+';
export type Gender = 'female' | 'male';

export const AGE_RANGES: { id: AgeRange; label: string }[] = [
  { id: '18-24', label: '18–24' },
  { id: '25-29', label: '25–29' },
  { id: '30-34', label: '30–34' },
  { id: '35-44', label: '35–44' },
  { id: '45-54', label: '45–54' },
  { id: '55+', label: '55+' },
];

export const GENDERS: { id: Gender; label: string }[] = [
  { id: 'female', label: 'Женский' },
  { id: 'male', label: 'Мужской' },
];


export interface AudienceRow {
  dim: 'age' | 'gender' | 'role';
  value: string;
  people: number;
}

/** Аудитория для админки: только количества по группам (функция audience_stats, миграция 027) */
export async function fetchAudienceStats(): Promise<AudienceRow[] | null> {
  const sb = getSupabaseBrowser();
  if (!sb) return null;
  const { data, error } = await sb.rpc('audience_stats');
  if (error) return null;
  return (data ?? []).map((r: { dim: AudienceRow['dim']; value: string; people: number | string }) => ({ ...r, people: Number(r.people) }));
}
