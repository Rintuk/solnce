import { formatPrice, formatPriceShort, MONTHS_NOMINATIVE, monthGrid, priceForDate, tariffFor, toISODate, WEEKDAYS_SHORT } from '@solnce/api-client';
import type { Property } from '@solnce/types';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { colors, extra, font } from '@/constants/theme';

type Props = {
  property: Property;
  months: { year: number; month: number }[];
  blocked: Set<string>;
  today: string;
  checkIn: string | null;
  checkOut: string | null;
  onSelect: (iso: string) => void;
};

export function BookingCalendar({ property, months, blocked, today, checkIn, checkOut, onSelect }: Props) {
  return (
    <View style={{ gap: 18 }}>
      {months.map(({ year, month }) => (
        <View key={`${year}-${month}`}>
          <Text variant="title" style={{ marginBottom: 8 }}>
            {MONTHS_NOMINATIVE[month]} {year}
          </Text>
          <View style={styles.row}>
            {WEEKDAYS_SHORT.map((w, i) => (
              <Text key={w} variant="small" style={[styles.weekday, i >= 5 ? { color: '#8A6A1F' } : null]}>
                {w}
              </Text>
            ))}
          </View>
          <View style={styles.grid}>
            {monthGrid(year, month).map((d, i) => {
              if (!d) return <View key={`e${i}`} style={styles.cell} />;
              const iso = toISODate(d);
              const past = iso < today;
              const isBlocked = blocked.has(iso);
              const disabled = past || isBlocked;
              const tariff = tariffFor(iso);
              const isStart = iso === checkIn;
              const isEnd = iso === checkOut;
              const inRange = !!checkIn && !!checkOut && iso > checkIn && iso < checkOut;
              const edge = isStart || isEnd;

              const bg = edge
                ? colors.sunsetCoral
                : inRange
                  ? extra.inRange
                  : disabled
                    ? 'transparent'
                    : tariff === 'high'
                      ? extra.highSeasonBg
                      : tariff === 'weekend'
                        ? extra.weekendBg
                        : colors.surface;

              const tariffLabel = tariff === 'high' ? 'высокий сезон' : tariff === 'weekend' ? 'выходной тариф' : 'обычный тариф';
              return (
                <View key={iso} style={styles.cell}>
                  <Pressable
                    disabled={disabled}
                    onPress={() => onSelect(iso)}
                    accessibilityRole="button"
                    accessibilityState={{ disabled, selected: edge || inRange }}
                    accessibilityLabel={`${d.getDate()} ${MONTHS_NOMINATIVE[month].toLowerCase()}, ${isBlocked ? 'занято' : past ? 'прошедшая дата' : `${tariffLabel}, ${formatPrice(priceForDate(property, iso))}`}`}
                    style={[styles.day, { backgroundColor: bg }]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        disabled ? styles.dayDisabled : null,
                        isBlocked ? { textDecorationLine: 'line-through' } : null,
                        inRange ? { color: colors.tealText, fontFamily: font.semibold } : null,
                        edge ? { color: '#FFFFFF', fontFamily: font.bold } : null,
                      ]}
                    >
                      {d.getDate()}
                    </Text>
                    {!disabled && !edge ? (
                      <Text style={[styles.price, inRange ? { color: colors.tealText } : null]}>{formatPriceShort(priceForDate(property, iso))}</Text>
                    ) : null}
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      ))}
      <View style={styles.legend}>
        <LegendItem color={colors.surface} label="Обычный тариф" bordered />
        <LegendItem color={extra.weekendBg} label="Выходные +15%" />
        <LegendItem color={extra.highSeasonBg} label="Высокий сезон +35%" />
        <View style={styles.legendItem}>
          <Text style={[styles.dayText, styles.dayDisabled, { textDecorationLine: 'line-through', fontSize: 13 }]}>12</Text>
          <Text variant="small">Занято</Text>
        </View>
      </View>
    </View>
  );
}

function LegendItem({ color, label, bordered }: { color: string; label: string; bordered?: boolean }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }, bordered ? { borderWidth: 1, borderColor: colors.borderSand } : null]} />
      <Text variant="small">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 2 },
  day: { flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontFamily: font.medium, fontSize: 15, lineHeight: 19, color: colors.deepInk },
  dayDisabled: { color: '#A9B5B7' },
  price: { fontFamily: font.regular, fontSize: 9.5, lineHeight: 11, color: colors.textMuted },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 14, borderRadius: 4 },
});
