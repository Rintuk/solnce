/**
 * Дизайн-токены «Солнце и Море».
 * Источник: kit/design_tokens/tokens.json (стиль Coastal Editorial & Warm Minimalism).
 */
export const colors = {
  oceanTeal: '#00A896',
  turquoise: '#2EC4B6',
  sunsetCoral: '#FF6B4A',
  /** Коралл для текста на светлом фоне (контраст ≥ 4.5:1) */
  coralText: '#C2410C',
  warmSand: '#E9D8A6',
  terracotta: '#D97746',
  deepInk: '#0A2F35',
  bgCream: '#FAF7F2',
  surface: '#FFFFFF',
  textMuted: '#5C7276',
  borderSand: '#E6DFD3',
  /** Бирюза для текста и бейджей (контраст на белом ≥ 4.5:1) */
  tealText: '#00796B',
  tealSoft: '#E3F5F2',
  coralSoft: '#FFEDE8',
  sandSoft: '#F6EFD9',
  danger: '#C62828',
} as const;

export const fonts = {
  /** Заголовки и названия объектов */
  display: "Lora, Georgia, serif",
  /**
   * Интерфейс. Plus Jakarta Sans не содержит кириллицы,
   * поэтому для русского интерфейса основной — Inter.
   */
  sans: "Inter, 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
} as const;

export const radius = {
  card: 20,
  button: 14,
  pill: 9999,
  sheet: 28,
  input: 12,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const shadow = {
  soft: '0 10px 30px rgba(10, 47, 53, 0.08)',
  /** Параметры тени для React Native */
  softNative: {
    shadowColor: '#0A2F35',
    shadowOpacity: 0.08,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
} as const;

export * from './map';

export const tokens = { colors, fonts, radius, spacing, shadow };
export type Colors = typeof colors;
