import { formatNumber, plural } from '@solnce/api-client';
import type { HostStats } from '@solnce/types';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';

import { Text } from '@/components/Text';
import { colors, font } from '@/constants/theme';

type Point = HostStats['chart'][number];

const H = 200;
const PAD_TOP = 16;
const PAD_BOTTOM = 26;
const PAD_LEFT = 40;

function shortNumber(v: number): string {
  if (v >= 10_000) return `${Math.round(v / 1000)} тыс.`;
  if (v >= 1000) return `${(v / 1000).toFixed(1).replace('.', ',').replace(',0', '')} тыс.`;
  return String(Math.round(v));
}

/** Столбцы просмотров по периоду (одна ось); подсказка по нажатию — просмотры и запросы */
export function ViewsChart({ data }: { data: Point[] }) {
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  const maxViews = Math.max(1, ...data.map((d) => d.views)) * 1.15;
  const plotW = Math.max(0, width - PAD_LEFT);
  const plotH = H - PAD_TOP - PAD_BOTTOM;
  const slot = data.length ? plotW / data.length : 0;
  const barW = Math.min(36, slot * 0.5);
  const y = (v: number) => PAD_TOP + plotH - (v / maxViews) * plotH;
  const cx = (i: number) => PAD_LEFT + slot * i + slot / 2;
  const grid = [0, 0.5, 1].map((f) => ({ y: PAD_TOP + plotH - f * plotH, label: shortNumber((maxViews / 1.15) * f) }));

  const tip = active != null ? data[active] : null;

  return (
    <View>
      <View style={{ height: H }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Svg width={width} height={H}>
            {grid.map((g) => (
              <Line key={g.y} x1={PAD_LEFT} x2={width} y1={g.y} y2={g.y} stroke={colors.borderSand} strokeWidth={1} strokeDasharray={g.y === PAD_TOP + plotH ? undefined : '3 4'} />
            ))}
            {grid.map((g) => (
              <SvgText key={`l${g.y}`} x={PAD_LEFT - 6} y={g.y + 4} fontSize={10} fill={colors.textMuted} textAnchor="end" fontFamily={font.regular}>
                {g.label}
              </SvgText>
            ))}
            {data.map((d, i) => {
              const top = y(d.views);
              const isActive = active === i;
              return (
                <Rect
                  key={d.label}
                  x={cx(i) - barW / 2}
                  y={top}
                  width={barW}
                  height={PAD_TOP + plotH - top}
                  rx={6}
                  fill={isActive ? colors.tealText : colors.oceanTeal}
                  opacity={active == null || isActive ? 1 : 0.55}
                />
              );
            })}
            {data.map((d, i) => (
              <SvgText key={`x${d.label}`} x={cx(i)} y={H - 8} fontSize={11} fill={active === i ? colors.deepInk : colors.textMuted} textAnchor="middle" fontFamily={active === i ? font.semibold : font.regular}>
                {d.label}
              </SvgText>
            ))}
          </Svg>
        ) : null}

        {/* Зоны нажатия поверх столбцов */}
        {width > 0
          ? data.map((d, i) => (
              <Pressable
                key={`p${d.label}`}
                onPress={() => setActive((a) => (a === i ? null : i))}
                accessibilityRole="button"
                accessibilityLabel={`${d.label}: ${formatNumber(d.views)} ${plural(d.views, ['просмотр', 'просмотра', 'просмотров'])}, ${d.requests} ${plural(d.requests, ['запрос', 'запроса', 'запросов'])}`}
                style={{ position: 'absolute', left: PAD_LEFT + slot * i, top: 0, width: slot, height: H }}
              />
            ))
          : null}

        {tip && active != null ? (
          <View
            pointerEvents="none"
            style={[
              styles.tip,
              {
                left: Math.min(Math.max(cx(active) - 70, 0), width - 140),
                top: Math.max(0, y(tip.views) - 62),
              },
            ]}
          >
            <Text style={styles.tipValue}>
              {formatNumber(tip.views)} {plural(tip.views, ['просмотр', 'просмотра', 'просмотров'])}
            </Text>
            <Text style={styles.tipLabel}>
              {tip.label} · {tip.requests} {plural(tip.requests, ['запрос', 'запроса', 'запросов'])}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tip: { position: 'absolute', width: 140, backgroundColor: colors.deepInk, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, alignItems: 'center' },
  tipValue: { color: '#FFFFFF', fontFamily: font.bold, fontSize: 15 },
  tipLabel: { color: '#CFE3E5', fontFamily: font.regular, fontSize: 11 },
});
