import type { HostListing, Property } from '@solnce/types';
import { baseProperties, getHost, hostPropertyIds } from '@solnce/api-client';
import { fromProperty } from './listings';

/** Владелец объектов-примеров в демо (тот же id, что у демо-хозяина) */
const DEMO_OWNER = 'demo';

/** Строка в списке объявлений администратора */
export interface AdminListing {
  id: string;
  property: Property;
  /** Сохранённая версия (созданная хозяином или изменённая модератором) */
  listing?: HostListing;
  status: HostListing['status'];
  ownerId: string;
  hostName: string;
  settlement: string;
  updatedAt: string;
}

/**
 * Все объявления: примеры из каталога + созданные хозяевами в этом браузере.
 * После Supabase — select * from listings (политика «Администратор: всё»).
 */
export function allListings(local: HostListing[]): AdminListing[] {
  const byId = new Map(local.map((l) => [l.id, l]));
  const examples: AdminListing[] = baseProperties().map((p) => {
    const l = byId.get(p.id);
    return {
      id: p.id,
      property: l ?? p,
      listing: l,
      status: l?.status ?? 'published',
      ownerId: l?.ownerId ?? exampleOwner(p.id, p.hostId),
      hostName: l?.hostName || getHost(p.hostId)?.name || 'Хозяин',
      settlement: l?.settlement || p.city,
      updatedAt: l?.updatedAt ?? '',
    };
  });
  const created: AdminListing[] = local
    .filter((l) => !baseProperties().some((p) => p.id === l.id))
    .map((l) => ({
      id: l.id,
      property: l,
      listing: l,
      status: l.status,
      ownerId: l.ownerId,
      hostName: l.hostName || 'Хозяин',
      settlement: l.settlement,
      updatedAt: l.updatedAt,
    }));
  return [...created, ...examples]
    .filter((x) => x.status !== 'deleted')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function exampleOwner(id: string, hostId: string): string {
  return hostPropertyIds.includes(id) ? DEMO_OWNER : `host-${hostId}`;
}

/** Редактируемая копия объявления (у примера её может ещё не быть) */
export function editable(row: AdminListing): HostListing {
  return row.listing ?? fromProperty(row.property, row.ownerId, row.hostName);
}

const now = () => new Date().toISOString();

/** Снять с публикации: хозяин увидит причину и сможет отправить на повторную проверку */
export function blockListing(row: AdminListing, reason: string): HostListing {
  return { ...editable(row), status: 'blocked', moderation: { reason: reason.trim(), at: now() }, updatedAt: now() };
}

/** Вернуть в поиск после проверки */
export function approveListing(row: AdminListing): HostListing {
  return { ...editable(row), status: 'published', moderation: undefined, updatedAt: now() };
}

/** Частые причины снятия — подставляются одним нажатием */
export const BLOCK_REASONS = ['Фото не соответствуют жилью', 'Неверный адрес или место', 'Контакты или ссылки в описании', 'Подозрение на обман', 'Дубликат объявления'];
