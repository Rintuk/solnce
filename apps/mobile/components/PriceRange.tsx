import { formatPrice } from '@solnce/api-client';
import { useRef, useState } from 'react';
import { PanResponder, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';

import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';

type Props = {
  min: number;
  max: number;
  step: number;
  value: [number, number];
  onChange: (v: [number, number]) => void;
  histogram: number[];
};

const THUMB = 28;

/** Слайдер диапазона цен с гистограммой (PanResponder, без сторонних библиотек) */
export function PriceRange({ min, max, step, value, onChange, histogram }: Props) {
  const [width, setWidth] = useState(0);
  const latest = useRef({ value, width, onChange });
  latest.current = { value, width, onChange };

  const toX = (v: number) => ((v - min) / (max - min)) * width;
  const snap = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));

  const makeResponder = (which: 0 | 1) => {
    let startX = 0;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const { value: v, width: w } = latest.current;
        startX = ((v[which] - min) / (max - min)) * w;
      },
      onPanResponderMove: (_, g) => {
        const { value: v, width: w, onChange: cb } = latest.current;
        if (!w) return;
        const raw = min + ((startX + g.dx) / w) * (max - min);
        const next = snap(raw);
        if (which === 0) cb([Math.min(next, v[1] - step), v[1]]);
        else cb([v[0], Math.max(next, v[0] + step)]);
      },
    });
  };

  const lowResponder = useRef(makeResponder(0)).current;
  const highResponder = useRef(makeResponder(1)).current;

  const onA11y = (which: 0 | 1) => (e: AccessibilityActionEvent) => {
    const d = e.nativeEvent.actionName === 'increment' ? step * 2 : -step * 2;
    if (which === 0) onChange([Math.min(snap(value[0] + d), value[1] - step), value[1]]);
    else onChange([value[0], Math.max(snap(value[1] + d), value[0] + step)]);
  };

  const peak = Math.max(1, ...histogram);
  const binSize = (max - min) / histogram.length;

  return (
    <View>
      <View style={styles.histogram}>
        {histogram.map((c, i) => {
          const from = min + i * binSize;
          const inside = from + binSize > value[0] && from < value[1];
          return <View key={i} style={[styles.bar, { height: 8 + (c / peak) * 56, backgroundColor: inside ? colors.oceanTeal : colors.borderSand }]} />;
        })}
      </View>
      <View style={styles.trackArea} onLayout={(e) => setWidth(e.nativeEvent.layout.width - THUMB)}>
        <View style={styles.track} />
        {width > 0 ? (
          <>
            <View style={[styles.trackActive, { left: THUMB / 2 + toX(value[0]), width: toX(value[1]) - toX(value[0]) }]} />
            <View
              {...lowResponder.panHandlers}
              style={[styles.thumb, { left: toX(value[0]) }]}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel="Минимальная цена"
              accessibilityValue={{ text: formatPrice(value[0]) }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={onA11y(0)}
              hitSlop={10}
            />
            <View
              {...highResponder.panHandlers}
              style={[styles.thumb, { left: toX(value[1]) }]}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel="Максимальная цена"
              accessibilityValue={{ text: formatPrice(value[1]) }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={onA11y(1)}
              hitSlop={10}
            />
          </>
        ) : null}
      </View>
      <View style={styles.values}>
        <View style={styles.valueBox}>
          <Text variant="small">Минимум</Text>
          <Text variant="label">{formatPrice(value[0])}</Text>
        </View>
        <View style={styles.dash} />
        <View style={styles.valueBox}>
          <Text variant="small">Максимум</Text>
          <Text variant="label">
            {formatPrice(value[1])}
            {value[1] >= max ? '+' : ''}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  histogram: { flexDirection: 'row', alignItems: 'flex-end', height: 64, gap: 3, paddingHorizontal: THUMB / 2 },
  bar: { flex: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  trackArea: { height: 44, justifyContent: 'center' },
  track: { position: 'absolute', left: THUMB / 2, right: THUMB / 2, height: 4, borderRadius: 2, backgroundColor: colors.borderSand },
  trackActive: { position: 'absolute', height: 4, borderRadius: 2, backgroundColor: colors.oceanTeal },
  thumb: {
    position: 'absolute',
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.oceanTeal,
    shadowColor: colors.deepInk,
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  values: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  valueBox: { flex: 1, borderWidth: 1, borderColor: colors.borderSand, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.surface },
  dash: { width: 12, height: 1.5, backgroundColor: colors.textMuted },
});
