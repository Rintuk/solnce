import { colors, radius, shadow, spacing } from '@solnce/design-tokens';

export { colors, radius, shadow, spacing };

/** Имена шрифтов, загружаемых в корневом _layout через useFonts */
export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  display: 'Lora_600SemiBold',
  displayBold: 'Lora_700Bold',
} as const;

/** Карточка: белая, скругление 20, мягкая тень */
export const card = {
  backgroundColor: colors.surface,
  borderRadius: radius.card,
  ...shadow.softNative,
} as const;

/** Минимальная зона нажатия */
export const HIT = 44;

/** Цвета иллюстраций и графиков, не входящие в токены */
export const extra = {
  inRange: '#D7F0EC',
  highSeasonBg: '#FCE3D3',
  weekendBg: '#F6EFD9',
  pressed: 'rgba(10, 47, 53, 0.06)',
  overlay: 'rgba(10, 47, 53, 0.45)',
  glass: 'rgba(255, 255, 255, 0.9)',
} as const;
