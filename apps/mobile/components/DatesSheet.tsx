import { MONTHS_GENITIVE, MONTHS_NOMINATIVE, WEEKDAYS_SHORT, formatRange, monthGrid, startOfToday, toISODate } from '@solnce/api-client';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/Text';
import { Button } from '@/components/ui';
import { colors, font, radius } from '@/constants/theme';

/** Шторка выбора дат поиска: два месяца, нажать заезд, затем выезд */
export function DatesSheet({
  visible,
  checkIn,
  checkOut,
  onClose,
  onApply,
}: {
  visible: boolean;
  checkIn: string | null;
  checkOut: string | null;
  onClose: () => void;
  onApply: (checkIn: string | null, checkOut: string | null) => void;
}) {
  const insets = useSafeAreaInsets();
  const [a, setA] = useState<string | null>(checkIn);
  const [b, setB] = useState<string | null>(checkOut);
  const today = startOfToday();
  const todayIso = toISODate(today);
  const months = [0, 1].map((i) => new Date(today.getFullYear(), today.getMonth() + i, 1));

  const pick = (iso: string) => {
    if (!a || b || iso <= a) {
      setA(iso);
      setB(null);
    } else setB(iso);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose} onShow={() => (setA(checkIn), setB(checkOut))}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Закрыть выбор дат" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.grabber} />
        <Text variant="h2">Даты поездки</Text>
        <Text variant="caption" style={{ marginTop: 2 }}>
          {a && b ? formatRange(a, b) : a ? 'Теперь выберите дату выезда' : 'Нажмите дату заезда, затем выезда'}
        </Text>
        <ScrollView style={{ marginTop: 12 }} contentContainerStyle={{ gap: 18 }}>
          {months.map((m) => {
            const cells = monthGrid(m.getFullYear(), m.getMonth());
            return (
              <View key={m.getMonth()}>
                <Text variant="title" style={{ marginBottom: 6 }}>
                  {MONTHS_NOMINATIVE[m.getMonth()]} {m.getFullYear()}
                </Text>
                <View style={styles.row}>
                  {WEEKDAYS_SHORT.map((w) => (
                    <Text key={w} variant="small" style={styles.weekday}>
                      {w}
                    </Text>
                  ))}
                </View>
                <View style={styles.row}>
                  {cells.map((d, i) => {
                    if (!d) return <View key={i} style={styles.cell} />;
                    const iso = toISODate(d);
                    const past = iso < todayIso;
                    const edge = iso === a || iso === b;
                    const inRange = !!(a && b && iso > a && iso < b);
                    return (
                      <Pressable
                        key={i}
                        disabled={past}
                        onPress={() => pick(iso)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: edge, disabled: past }}
                        accessibilityLabel={`${d.getDate()} ${MONTHS_GENITIVE[d.getMonth()]}`}
                        style={[styles.cell, inRange ? styles.inRange : null]}
                      >
                        <View style={[styles.day, edge ? styles.dayEdge : null]}>
                          <Text style={[styles.dayText, past ? { color: '#A9B6B8' } : null, edge ? { color: '#FFFFFF', fontFamily: font.bold } : null]}>{d.getDate()}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </ScrollView>
        <View style={styles.actions}>
          <Button title="Сбросить" variant="secondary" onPress={() => (setA(null), setB(null))} style={{ flex: 1 }} />
          <Button
            title="Готово"
            onPress={() => {
              onApply(a && b ? a : null, a && b ? b : null);
              onClose();
            }}
            style={{ flex: 2 }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(10,47,53,0.4)' },
  sheet: { maxHeight: '88%', backgroundColor: colors.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingHorizontal: 18, paddingTop: 10 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderSand, marginBottom: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', paddingVertical: 4 },
  cell: { width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' },
  inRange: { backgroundColor: colors.tealSoft },
  day: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  dayEdge: { backgroundColor: colors.oceanTeal },
  dayText: { fontFamily: font.medium, fontSize: 15, color: colors.deepInk },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
