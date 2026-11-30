import type { PhotoTone } from '@solnce/types';
import { useId } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Text } from '@/components/Text';
import { colors, font } from '@/constants/theme';

type Palette = {
  label: string;
  sky: [string, string];
  sun: string;
  sunPos: [number, number, number];
  sea: [string, string];
  sand: [string, string];
  sandTop: number;
  reflection?: boolean;
};

export const TONES: Record<PhotoTone, Palette> = {
  lagoon: { label: 'Лагуна', sky: ['#BFE7EE', '#EEF8F4'], sun: '#FFE3A0', sunPos: [305, 72, 26], sea: ['#43CDBF', '#00A896'], sand: ['#F5E9C9', '#E9D8A6'], sandTop: 236 },
  sunset: { label: 'Закат', sky: ['#F59A7A', '#FFE2C2'], sun: '#FF6B4A', sunPos: [200, 160, 36], sea: ['#2D8F92', '#145F69'], sand: ['#EECB9A', '#D9A66C'], sandTop: 246, reflection: true },
  sand: { label: 'Пляж', sky: ['#F8E8CB', '#FFF8EC'], sun: '#FFC163', sunPos: [92, 78, 24], sea: ['#8FDCD2', '#4DBDB0'], sand: ['#F3E3B6', '#E2C88A'], sandTop: 214 },
  tropic: { label: 'Тропики', sky: ['#A3E1D8', '#E8F7F2'], sun: '#FFE08A', sunPos: [112, 62, 22], sea: ['#13B09E', '#04776E'], sand: ['#ECDDB2', '#D8C38B'], sandTop: 240 },
};

type Props = {
  tone: PhotoTone;
  /** Вариант сюжета: пальма, вилла или бунгало (для разнообразия кадров) */
  variant?: number;
  style?: StyleProp<ViewStyle>;
  /** Подпись-подсказка; false — без подписи */
  caption?: string | false;
  captionPosition?: 'bottom-left' | 'top-left' | 'top-right';
  /** Реальное фото поверх иллюстрации (иллюстрация видна, пока снимок грузится) */
  uri?: string;
};

/**
 * Иллюстрация-заглушка вместо фото объекта: небо, солнце, линия моря, песок.
 * Используется, пока нет реальных снимков.
 */
export function PhotoArt({ tone, variant = 0, style, caption, captionPosition = 'bottom-left', uri }: Props) {
  const raw = useId();
  const id = raw.replace(/[^a-zA-Z0-9]/g, '');
  const p = TONES[tone];
  const [sx, sy, sr] = p.sunPos;
  const scene = tone === 'tropic' ? 0 : variant % 3;
  const st = p.sandTop;
  const shore = `M0 ${st} C 90 ${st - 22}, 210 ${st + 18}, 400 ${st - 12}`;
  const label = caption === false ? null : caption ?? (uri ? null : `${p.label} · фото скоро`);

  return (
    <View style={[styles.wrap, { backgroundColor: p.sky[1] }, style]} accessible accessibilityRole="image" accessibilityLabel={`Иллюстрация: ${p.label.toLowerCase()} у моря`}>
      <Svg width="100%" height="100%" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={p.sky[0]} />
            <Stop offset="1" stopColor={p.sky[1]} />
          </LinearGradient>
          <LinearGradient id={`sea${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={p.sea[0]} />
            <Stop offset="1" stopColor={p.sea[1]} />
          </LinearGradient>
          <LinearGradient id={`sand${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={p.sand[0]} />
            <Stop offset="1" stopColor={p.sand[1]} />
          </LinearGradient>
        </Defs>

        <Rect x={0} y={0} width={400} height={300} fill={`url(#sky${id})`} />
        <Circle cx={sx} cy={sy} r={sr * 2.1} fill={p.sun} opacity={0.18} />
        <Circle cx={sx} cy={sy} r={sr * 1.45} fill={p.sun} opacity={0.25} />
        <Circle cx={sx} cy={sy} r={sr} fill={p.sun} />

        <G opacity={0.75}>
          <Ellipse cx={tone === 'sand' ? 260 : 90} cy={56} rx={38} ry={8} fill="#FFFFFF" />
          <Ellipse cx={tone === 'sand' ? 290 : 120} cy={48} rx={22} ry={7} fill="#FFFFFF" />
          <Ellipse cx={tone === 'lagoon' ? 190 : 330} cy={98} rx={28} ry={5} fill="#FFFFFF" opacity={0.7} />
        </G>

        <Rect x={0} y={168} width={400} height={132} fill={`url(#sea${id})`} />
        {p.reflection ? (
          <G stroke={colors.sunsetCoral} strokeLinecap="round" opacity={0.8}>
            <Path d={`M${sx - 46} 178 H${sx + 46}`} strokeWidth={4} />
            <Path d={`M${sx - 30} 190 H${sx + 30}`} strokeWidth={3.5} />
            <Path d={`M${sx - 20} 202 H${sx + 20}`} strokeWidth={3} />
            <Path d={`M${sx - 10} 213 H${sx + 10}`} strokeWidth={2.5} />
          </G>
        ) : null}
        <G stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.45}>
          <Path d="M30 190 q12 -5 24 0 t24 0" />
          <Path d="M250 198 q12 -5 24 0 t24 0" />
          <Path d="M120 212 q12 -5 24 0 t24 0" />
          <Path d="M320 222 q10 -4 20 0 t20 0" />
        </G>

        <Path d={`${shore} L400 300 L0 300 Z`} fill={`url(#sand${id})`} />
        <Path d={shore} stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={0.75} />

        {scene === 0 ? <Palm x={tone === 'tropic' ? 300 : 320} y={st + 2} /> : null}
        {tone === 'tropic' ? <Palm x={58} y={st + 10} flip small /> : null}
        {scene === 1 ? <Villa x={40} y={st - 4} /> : null}
        {scene === 2 ? <Hut x={56} y={st} /> : null}
      </Svg>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
      {label ? (
        <View style={[styles.caption, captionStyles[captionPosition]]} pointerEvents="none">
          <Text style={styles.captionText}>{label}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Palm({ x, y, flip, small }: { x: number; y: number; flip?: boolean; small?: boolean }) {
  const s = small ? 0.75 : 1;
  const d = flip ? -1 : 1;
  return (
    <G transform={`translate(${x} ${y}) scale(${d * s} ${s})`}>
      <Path d="M0 0 C 4 -40, 14 -80, 34 -112" stroke="#7A6248" strokeWidth={7} strokeLinecap="round" fill="none" />
      <G fill="#2F7D5B">
        <Path d="M34 -112 C 10 -124, -14 -118, -26 -100 C -6 -110, 14 -110, 34 -112 Z" />
        <Path d="M34 -112 C 58 -130, 84 -124, 96 -106 C 74 -116, 54 -114, 34 -112 Z" />
        <Path d="M34 -112 C 22 -138, 30 -158, 46 -164 C 40 -146, 38 -128, 34 -112 Z" />
        <Path d="M34 -112 C 60 -112, 76 -94, 78 -74 C 66 -92, 50 -104, 34 -112 Z" />
        <Path d="M34 -112 C 10 -108, -4 -90, -6 -70 C 6 -90, 20 -104, 34 -112 Z" />
      </G>
      <Circle cx={34} cy={-110} r={5} fill="#7A6248" />
    </G>
  );
}

function Villa({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Rect x={0} y={-58} width={118} height={58} fill="#FFFFFF" />
      <Rect x={-6} y={-64} width={130} height={8} rx={2} fill="#F1ECE2" />
      <Rect x={70} y={-98} width={56} height={40} fill="#FFFFFF" />
      <Rect x={66} y={-104} width={64} height={7} rx={2} fill="#F1ECE2" />
      <Rect x={12} y={-44} width={22} height={30} fill={colors.oceanTeal} opacity={0.55} />
      <Rect x={44} y={-44} width={22} height={30} fill={colors.oceanTeal} opacity={0.55} />
      <Rect x={82} y={-88} width={32} height={20} fill={colors.oceanTeal} opacity={0.5} />
      <Rect x={80} y={-34} width={26} height={34} fill={colors.terracotta} opacity={0.7} />
      <Rect x={-10} y={0} width={150} height={10} rx={3} fill="#4FD1C5" opacity={0.9} />
    </G>
  );
}

function Hut({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Rect x={10} y={-46} width={78} height={46} fill="#F4E3C3" />
      <Path d="M-8 -44 L49 -86 L106 -44 Z" fill="#C9A066" />
      <Path d="M4 -52 L49 -84 L94 -52" stroke="#A9804A" strokeWidth={2} fill="none" />
      <Rect x={38} y={-30} width={22} height={30} fill="#8C6A44" />
      <Rect x={16} y={-36} width={16} height={14} fill={colors.oceanTeal} opacity={0.5} />
      <Rect x={66} y={-36} width={16} height={14} fill={colors.oceanTeal} opacity={0.5} />
    </G>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden' },
  caption: {
    position: 'absolute',
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  captionText: { fontFamily: font.medium, fontSize: 11, lineHeight: 15, color: colors.deepInk },
});

const captionStyles = StyleSheet.create({
  'bottom-left': { left: 12, bottom: 12 },
  'top-left': { left: 12, top: 12 },
  'top-right': { right: 12, top: 12 },
});
