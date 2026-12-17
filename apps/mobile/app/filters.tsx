import { amenities, filterProperties, getProperties, plural, priceHistogram, PRICE_BOUNDS, propertyTypes } from '@solnce/api-client';
import type { AmenityId, PropertyType, SearchFilters } from '@solnce/types';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmenityIcon, CategoryIcon } from '@/components/domainIcons';
import { CloseIcon } from '@/components/icons';
import { PriceRange } from '@/components/PriceRange';
import { Text } from '@/components/Text';
import { Button, Chip, Divider, IconButton, StickyFooter } from '@/components/ui';
import { colors, HIT } from '@/constants/theme';
import { DEFAULT_FILTERS, useApp } from '@/context/AppState';

/** Значки из набора мобильного приложения; для остальных типов — домик */
const TYPE_ICON: Partial<Record<PropertyType, 'villa' | 'bungalow' | 'surf' | 'beachfront'>> = {
  house: 'villa',
  townhouse: 'villa',
  recreation: 'bungalow',
  apartment: 'beachfront',
};

export default function FiltersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { filters, setFilters } = useApp();
  const [draft, setDraft] = useState<SearchFilters>(filters);

  const all = getProperties();
  const histogram = useMemo(() => priceHistogram(all), [all]);
  const count = useMemo(() => filterProperties(all, draft).length, [all, draft]);

  const range: [number, number] = [draft.priceMin ?? PRICE_BOUNDS.min, draft.priceMax ?? PRICE_BOUNDS.max];

  const toggleIn = <T,>(list: T[] | undefined, v: T) => (list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v]);

  const apply = () => {
    setFilters(draft);
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgCream }}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
        <IconButton label="Закрыть фильтры" onPress={() => router.back()}>
          <CloseIcon size={22} />
        </IconButton>
        <Text variant="title" style={{ flex: 1, textAlign: 'center' }} accessibilityRole="header">
          Фильтры
        </Text>
        <Pressable
          onPress={() => setDraft({ ...DEFAULT_FILTERS, query: draft.query, category: draft.category })}
          accessibilityRole="button"
          style={{ minHeight: HIT, minWidth: HIT, justifyContent: 'center', paddingHorizontal: 8 }}
        >
          <Text variant="label" color={colors.tealText}>
            Сбросить
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
        <Text variant="h2">Цена за сутки</Text>
        <Text variant="caption" style={{ marginBottom: 12 }}>
          Распределение цен по всем вариантам
        </Text>
        <PriceRange
          min={PRICE_BOUNDS.min}
          max={PRICE_BOUNDS.max}
          step={PRICE_BOUNDS.step}
          value={range}
          histogram={histogram}
          onChange={([lo, hi]) =>
            setDraft((d) => ({
              ...d,
              priceMin: lo <= PRICE_BOUNDS.min ? undefined : lo,
              priceMax: hi >= PRICE_BOUNDS.max ? undefined : hi,
            }))
          }
        />

        <Divider style={styles.divider} />

        <Text variant="h2" style={{ marginBottom: 12 }}>
          Тип жилья
        </Text>
        <View style={styles.grid}>
          {propertyTypes.map((t) => {
            const selected = !!draft.types?.includes(t.id);
            return (
              <Pressable
                key={t.id}
                onPress={() => setDraft((d) => ({ ...d, types: toggleIn(d.types, t.id) }))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                style={[styles.typeCard, selected ? styles.typeCardOn : null]}
              >
                <CategoryIcon id={TYPE_ICON[t.id] ?? 'villa'} size={26} />
                <Text variant="label">{t.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Divider style={styles.divider} />

        <Text variant="h2" style={{ marginBottom: 12 }}>
          Удобства
        </Text>
        <View style={styles.chips}>
          {amenities.map((a) => (
            <Chip
              key={a.id}
              label={a.label}
              selected={!!draft.amenities?.includes(a.id)}
              icon={<AmenityIcon id={a.id as AmenityId} size={18} />}
              onPress={() => setDraft((d) => ({ ...d, amenities: toggleIn(d.amenities, a.id) }))}
            />
          ))}
        </View>

        <Divider style={styles.divider} />

        <Text variant="h2" style={{ marginBottom: 4 }}>
          Правила отмены
        </Text>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text variant="bodyMedium">Бесплатная отмена</Text>
            <Text variant="caption">Полный возврат при отмене до заезда</Text>
          </View>
          <Switch
            value={!!draft.freeCancellation}
            onValueChange={(v) => setDraft((d) => ({ ...d, freeCancellation: v }))}
            trackColor={{ true: colors.oceanTeal, false: colors.borderSand }}
            thumbColor="#FFFFFF"
            accessibilityLabel="Только с бесплатной отменой"
          />
        </View>
      </ScrollView>

      <StickyFooter>
        <Button
          title={count ? `Показать ${count} ${plural(count, ['вариант', 'варианта', 'вариантов'])}` : 'Нет подходящих вариантов'}
          disabled={!count}
          onPress={apply}
          full
        />
      </StickyFooter>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSand,
    backgroundColor: colors.surface,
  },
  divider: { marginVertical: 22 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  typeCard: {
    width: '48%',
    flexGrow: 1,
    minHeight: 64,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderSand,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  typeCardOn: { borderColor: colors.oceanTeal, backgroundColor: colors.tealSoft, borderWidth: 1.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
});
