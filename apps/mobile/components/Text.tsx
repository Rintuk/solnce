import { Text as RNText, type TextProps, type TextStyle, StyleSheet } from 'react-native';

import { colors, font } from '@/constants/theme';

type Variant = 'display' | 'h1' | 'h2' | 'h3' | 'title' | 'body' | 'bodyMedium' | 'label' | 'caption' | 'small' | 'price';

const variants: Record<Variant, TextStyle> = {
  display: { fontFamily: font.displayBold, fontSize: 30, lineHeight: 38 },
  h1: { fontFamily: font.display, fontSize: 26, lineHeight: 33 },
  h2: { fontFamily: font.display, fontSize: 21, lineHeight: 28 },
  h3: { fontFamily: font.display, fontSize: 18, lineHeight: 24 },
  title: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: font.medium, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: font.semibold, fontSize: 14, lineHeight: 19 },
  caption: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  small: { fontFamily: font.medium, fontSize: 11.5, lineHeight: 15, color: colors.textMuted },
  price: { fontFamily: font.bold, fontSize: 17, lineHeight: 22 },
};

export type AppTextProps = TextProps & {
  variant?: Variant;
  color?: string;
  align?: TextStyle['textAlign'];
};

/** Текст интерфейса: Inter для UI, Lora для заголовков */
export function Text({ variant = 'body', color, align, style, ...rest }: AppTextProps) {
  return (
    <RNText
      {...rest}
      style={[styles.base, variants[variant], color ? { color } : null, align ? { textAlign: align } : null, style]}
    />
  );
}

const styles = StyleSheet.create({
  base: { color: colors.deepInk },
});
