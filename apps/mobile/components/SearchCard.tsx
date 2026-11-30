import { formatRange } from '@solnce/api-client';
import type { SearchFilters } from '@solnce/types';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';

import { DatesSheet } from '@/components/DatesSheet';
import { TactileButton } from '@/components/TactileButton';
import { CalendarIcon, ChevronDownIcon, UsersIcon } from '@/components/icons';
import { Text } from '@/components/Text';
import { colors, font } from '@/constants/theme';

const GUESTS = [0, 1, 2, 3, 4, 6, 8];

function SearchLineIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.tealText} strokeWidth={2.1} strokeLinecap="round">
      <Circle cx={11} cy={11} r={7} />
      <Path d="M20 20l-3.6-3.6" />
    </Svg>
  );
}

/** Объёмный круглый медальон с иконкой */
function Medal({ children }: { children: ReactNode }) {
  return <View style={styles.medal}>{children}</View>;
}

/** Акварельные пятна бирюзы и песка (мягкие радиальные градиенты) */
function Watercolor() {
  const blob = (id: string, color: string, o: number) => (
    <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
      <Stop offset="0" stopColor={color} stopOpacity={o} />
      <Stop offset="0.6" stopColor={color} stopOpacity={o * 0.6} />
      <Stop offset="1" stopColor={color} stopOpacity={0} />
    </RadialGradient>
  );
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 400 300" preserveAspectRatio="none" pointerEvents="none">
      <Defs>
        {blob('wcTeal', '#7FD1C6', 0.55)}
        {blob('wcTeal2', '#2EC4B6', 0.3)}
        {blob('wcSand', '#E9D8A6', 0.75)}
        {blob('wcSand2', '#E9C98E', 0.55)}
      </Defs>
      <Ellipse cx={40} cy={130} rx={120} ry={95} fill="url(#wcTeal)" />
      <Ellipse cx={70} cy={230} rx={80} ry={55} fill="url(#wcTeal2)" />
      <Ellipse cx={360} cy={50} rx={110} ry={75} fill="url(#wcSand)" />
      <Ellipse cx={350} cy={250} rx={105} ry={70} fill="url(#wcSand2)" />
    </Svg>
  );
}


/** Блок поиска: акварельная подложка, белые «таблетки» с медальонами */
export function SearchCard({ filters, onChange, onSubmit }: { filters: SearchFilters; onChange: (f: SearchFilters) => void; onSubmit: () => void }) {
  const [datesOpen, setDatesOpen] = useState(false);
  const guests = filters.guests ?? 0;
  const hasDates = !!(filters.checkIn && filters.checkOut);
  const nextGuests = () => onChange({ ...filters, guests: GUESTS[(GUESTS.indexOf(guests) + 1) % GUESTS.length] || undefined });

  return (
    <View style={styles.wrap}>
      <Watercolor />
      <View style={styles.card}>
        <View style={styles.pill}>
          <Medal>
            <SearchLineIcon />
          </Medal>
          <TextInput
            value={filters.query ?? ''}
            onChangeText={(q) => onChange({ ...filters, query: q })}
            placeholder="Куда поедем? Пляж, город"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            returnKeyType="search"
            onSubmitEditing={onSubmit}
            accessibilityLabel="Куда поедем? Пляж, город, страна"
          />
        </View>

        <View style={styles.row}>
          <Pressable onPress={() => setDatesOpen(true)} accessibilityRole="button" accessibilityLabel={hasDates ? `Даты: ${formatRange(filters.checkIn!, filters.checkOut!)}` : 'Даты: выбрать'} style={[styles.pill, styles.half]}>
            <Medal>
              <CalendarIcon size={21} color={colors.tealText} strokeWidth={2} />
            </Medal>
            <Text style={styles.pillText} numberOfLines={1}>
              Даты <Text style={styles.pillMuted}>• {hasDates ? formatRange(filters.checkIn!, filters.checkOut!) : 'Выбрать'}</Text>
            </Text>
          </Pressable>
          <Pressable onPress={nextGuests} accessibilityRole="button" accessibilityLabel={`Гости: ${guests ? `от ${guests}` : 'любое число'}. Нажмите, чтобы изменить`} style={[styles.pill, styles.half]}>
            <Medal>
              <UsersIcon size={21} color={colors.tealText} strokeWidth={2} />
            </Medal>
            <Text style={[styles.pillText, { flex: 1 }]} numberOfLines={1}>
              {guests ? `от ${guests} гост.` : 'Гости: любое'}
            </Text>
            <ChevronDownIcon size={16} color={colors.deepInk} />
          </Pressable>
        </View>

        <TactileButton title="Найти" onPress={onSubmit} style={{ alignSelf: 'center', width: '70%', marginTop: 4 }} />
      </View>

      <DatesSheet
        visible={datesOpen}
        checkIn={filters.checkIn ?? null}
        checkOut={filters.checkOut ?? null}
        onClose={() => setDatesOpen(false)}
        onApply={(checkIn, checkOut) => onChange({ ...filters, checkIn, checkOut })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: -16, paddingHorizontal: 16, paddingVertical: 18 },
  card: {
    gap: 10,
    padding: 14,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 58,
    paddingLeft: 6,
    paddingRight: 14,
    borderRadius: 29,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: '#DCE6EA',
    shadowColor: colors.deepInk,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  medal: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.deepInk,
    shadowOpacity: 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  input: { flex: 1, fontFamily: font.medium, fontSize: 16, color: colors.deepInk, paddingVertical: 0 },
  pillText: { fontFamily: font.medium, fontSize: 14, color: colors.deepInk, flexShrink: 1 },
  pillMuted: { fontFamily: font.regular, color: colors.textMuted },
});
