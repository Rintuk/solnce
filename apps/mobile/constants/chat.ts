import { conversations, getConversation, getHost, getProperty } from '@solnce/api-client';
import type { Conversation } from '@solnce/types';

/**
 * Диалог по id. Если диалога нет в моках, id трактуется как id объекта:
 * создаётся новый пустой диалог с хозяином этого объекта («Вопрос хозяину»).
 */
export function resolveConversation(id: string): Conversation | undefined {
  const existing = getConversation(id) ?? conversations.find((c) => c.propertyId === id);
  if (existing) return existing;
  const property = getProperty(id);
  if (!property) return undefined;
  const host = getHost(property.hostId);
  return {
    id: property.id,
    propertyId: property.id,
    withName: host?.name ?? 'Хозяин',
    withInitials: host?.initials ?? 'Х',
    bookingLabel: property.title,
    unread: 0,
    messages: [],
  };
}

export function nowTime(): string {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}
