import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

/** Цвета значков разделов — одни и те же в профиле и в заголовках страниц */
export type Tone = 'teal' | 'coral' | 'sand' | 'violet';
export const TONE: Record<Tone, string> = {
  teal: 'bg-teal-soft text-teal-text',
  coral: 'bg-coral-soft text-coral-text',
  sand: 'bg-sand-soft text-[#9A6A12] dark:text-[#E9C46A]',
  violet: 'bg-[#EEEAFB] text-[#5B4BB7] dark:bg-[#26213F] dark:text-[#B4A8F5]',
};

/** Значок раздела в цветной плашке (как в плитках профиля) */
export function IconBubble({ icon, tone, size = 'md' }: { icon: IconName; tone: Tone; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center ${size === 'lg' ? 'h-11 w-11 rounded-2xl md:h-12 md:w-12' : size === 'sm' ? 'h-9 w-9 rounded-xl' : 'h-10 w-10 rounded-2xl'} ${TONE[tone]}`}
      aria-hidden="true"
    >
      <Icon name={icon} size={size === 'lg' ? 22 : size === 'sm' ? 18 : 20} />
    </span>
  );
}

/**
 * Заголовок раздела: значок того же цвета, что в профиле, и название.
 * Один вид для «Радара», «Уведомлений», «Избранного», «Поездок» и других.
 */
export function PageTitle({ icon, tone, children, className = '' }: { icon: IconName; tone: Tone; children: ReactNode; className?: string }) {
  return (
    <h1 className={`flex items-center gap-3 font-display text-3xl font-bold md:text-4xl ${className}`}>
      <IconBubble icon={icon} tone={tone} size="lg" />
      <span className="min-w-0">{children}</span>
    </h1>
  );
}
