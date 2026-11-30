import { View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

import { Text } from '@/components/Text';
import { colors, font } from '@/constants/theme';

/** Логотип «Солнце и Море» (знак из logo.svg + текст шрифтами приложения) */
export function LogoMark({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.8} viewBox="8 8 64 56">
      <Line x1={40} y1={12} x2={40} y2={20} stroke={colors.deepInk} strokeWidth={2.5} strokeLinecap="round" />
      <Line x1={22} y1={18} x2={27} y2={24} stroke={colors.deepInk} strokeWidth={2.5} strokeLinecap="round" />
      <Line x1={58} y1={18} x2={53} y2={24} stroke={colors.deepInk} strokeWidth={2.5} strokeLinecap="round" />
      <Line x1={14} y1={32} x2={22} y2={34} stroke={colors.deepInk} strokeWidth={2.5} strokeLinecap="round" />
      <Line x1={66} y1={32} x2={58} y2={34} stroke={colors.deepInk} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M24 44 A16 16 0 0 1 56 44" fill={colors.sunsetCoral} stroke={colors.deepInk} strokeWidth={2.5} />
      <Path d="M12 50 Q26 44 40 50 T68 50" fill="none" stroke={colors.oceanTeal} strokeWidth={3} strokeLinecap="round" />
      <Path d="M18 58 Q30 53 42 58 T62 58" fill="none" stroke={colors.deepInk} strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

export function Logo({ align = 'center' }: { align?: 'center' | 'left' }) {
  return (
    <View style={{ alignItems: align === 'center' ? 'center' : 'flex-start', gap: 2 }} accessible accessibilityRole="image" accessibilityLabel="Солнце и Море, аренда у моря">
      <LogoMark />
      <Text style={{ fontFamily: font.displayBold, fontSize: 24, lineHeight: 30, color: colors.deepInk }}>Солнце и Море</Text>
      <Text style={{ fontFamily: font.bold, fontSize: 10, letterSpacing: 2.5, color: colors.tealText }}>АРЕНДА У МОРЯ</Text>
    </View>
  );
}
