import { categories, collectionPhotos, filterProperties, getProperties, plural } from '@solnce/api-client';
import type { CategoryId, Property, SearchFilters } from '@solnce/types';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryIcon } from '@/components/domainIcons';
import { CloseIcon, FilterIcon, ListIcon, MapIcon, SearchToneIcon } from '@/components/icons';
import { PhotoArt } from '@/components/PhotoArt';
import { PropertyCard } from '@/components/PropertyCard';
import { SearchCard } from '@/components/SearchCard';
import { SearchMap } from '@/components/SearchMap';
import { Text } from '@/components/Text';
import { Button, Card, IconButton, Segmented } from '@/components/ui';
import { colors, font, HIT, radius, shadow } from '@/constants/theme';
import { useApp } from '@/context/AppState';

type Mode = 'list' | 'map';

const COLLECTIONS: { label: string; apply: (f: SearchFilters) => SearchFilters }[] = [
  { label: 'Скрытые бухты', apply: (f) => ({ ...f, category: 'beachfront' }) },
  { label: 'Горящие предложения', apply: (f) => ({ ...f, priceMax: 12500 }) },
  { label: 'Лучшее для серфинга', apply: (f) => ({ ...f, category: 'surf' }) },
];

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { filters, setFilters, activeFilterCount, resetFilters, loggedIn, welcomeDismissed, dismissWelcome } = useApp();
  const [mode, setMode] = useState<Mode>('list');
  const listRef = useRef<FlatList<Property>>(null);

  const results = useMemo(() => filterProperties(getProperties(), filters), [filters]);
  const cardWidth = width - 32;

  const setCategory = (id: CategoryId) => setFilters((f) => ({ ...f, category: f.category === id ? null : id }));
  const hasAnyFilter = activeFilterCount > 0 || !!filters.category || !!filters.query;

  const filterButton = (
    <Pressable onPress={() => router.push('/filters')} accessibilityRole="button" accessibilityLabel={`Фильтры${activeFilterCount ? `, выбрано ${activeFilterCount}` : ''}`} style={styles.filterBtn}>
      <FilterIcon size={22} />
      {activeFilterCount ? (
        <View style={styles.filterBadge}>
          <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
        </View>
      ) : null}
    </Pressable>
  );

  const categoriesRow = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories} style={mode === 'list' ? { marginHorizontal: -16 } : null}>
      {categories.map((c) => {
        const active = filters.category === c.id;
        return (
          <Pressable key={c.id} onPress={() => setCategory(c.id)} accessibilityRole="button" accessibilityState={{ selected: active }} style={styles.category}>
            <View style={[styles.categoryCircle, active ? styles.categoryCircleActive : null]}>
              <CategoryIcon id={c.id} size={30} />
            </View>
            <Text style={[styles.categoryText, active ? { fontFamily: font.semibold } : null]} numberOfLines={1}>
              {c.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  const scrollToResults = () => {
    Keyboard.dismiss();
    if (results.length) listRef.current?.scrollToIndex({ index: 0, viewOffset: 64, animated: true });
  };

  const header = (
    <View>
      <SearchCard filters={filters} onChange={(f) => setFilters(() => f)} onSubmit={scrollToResults} />
      {categoriesRow}
      {!loggedIn && !welcomeDismissed ? (
        <Card style={styles.welcome}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="title">Добро пожаловать!</Text>
            <Text variant="caption">Войдите, чтобы сохранять избранное и отправлять запросы хозяевам в один тап.</Text>
            <Button title="Войти или зарегистрироваться" size="sm" onPress={() => router.push('/login')} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
          </View>
          <IconButton label="Скрыть приветствие" onPress={dismissWelcome} size={36}>
            <CloseIcon size={18} color={colors.textMuted} />
          </IconButton>
        </Card>
      ) : null}

      <View style={styles.banner}>
        <PhotoArt uri={collectionPhotos.coves} tone="lagoon" variant={1} style={StyleSheet.absoluteFill} caption={false} />
        <View style={styles.bannerContent}>
          <Text variant="small" color={colors.tealText} style={{ fontFamily: font.semibold, letterSpacing: 1 }}>
            РЕДАКЦИЯ СОВЕТУЕТ
          </Text>
          <Text variant="h1" style={{ maxWidth: 210 }}>
            Найди свой рай у моря
          </Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.collections}>
          {COLLECTIONS.map((c) => (
            <Pressable key={c.label} onPress={() => setFilters(c.apply)} accessibilityRole="button" style={styles.collection}>
              <Text variant="label" style={{ fontSize: 13 }}>
                {c.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={styles.resultsRow}>
        <Text variant="h2" style={{ flex: 1 }}>
          {results.length} {plural(results.length, ['вариант', 'варианта', 'вариантов'])}
        </Text>
        {filterButton}
        {hasAnyFilter ? (
          <Pressable
            onPress={() => {
              resetFilters();
              setFilters((f) => ({ ...f, category: null, query: '', checkIn: null, checkOut: null, guests: undefined }));
            }}
            accessibilityRole="button"
            style={{ minHeight: HIT, justifyContent: 'center' }}
          >
            <Text variant="label" color={colors.tealText}>
              Сбросить всё
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgCream }}>
      {mode === 'map' ? (
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <View style={styles.searchRow}>
          <View style={styles.capsule}>
            <SearchToneIcon size={22} />
            <View style={{ flex: 1 }}>
              <TextInput
                value={filters.query ?? ''}
                onChangeText={(q) => setFilters((f) => ({ ...f, query: q }))}
                placeholder="Куда поедем?"
                placeholderTextColor={colors.deepInk}
                style={styles.input}
                returnKeyType="search"
                accessibilityLabel="Поиск по городу или названию"
              />
              <Text variant="small" numberOfLines={1}>
                Пляж, даты, гости
              </Text>
            </View>
            {filters.query ? (
              <IconButton label="Очистить поиск" onPress={() => setFilters((f) => ({ ...f, query: '' }))} size={32}>
                <CloseIcon size={16} color={colors.textMuted} />
              </IconButton>
            ) : null}
          </View>
          {filterButton}
        </View>
        {categoriesRow}
      </View>
      ) : null}

      {mode === 'list' ? (
        <FlatList
          ref={listRef}
          data={results}
          onScrollToIndexFailed={() => listRef.current?.scrollToOffset({ offset: 420, animated: true })}
          keyExtractor={(p) => p.id}
          renderItem={({ item }) => <PropertyCard property={item} width={cardWidth} />}
          ListHeaderComponent={header}
          ItemSeparatorComponent={() => <View style={{ height: 18 }} />}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: insets.top, paddingBottom: 96 }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
              <SearchToneIcon size={40} />
              <Text variant="title">Ничего не нашлось</Text>
              <Text variant="caption" align="center">
                Попробуйте убрать часть фильтров или выбрать другую категорию.
              </Text>
              <Button
                title="Сбросить фильтры"
                variant="secondary"
                size="sm"
                onPress={() => {
                  resetFilters();
                  setFilters((f) => ({ ...f, category: null, query: '' }));
                }}
              />
            </Card>
          }
        />
      ) : (
        <SearchMap properties={results} bottomInset={64} />
      )}

      <View style={styles.toggleWrap} pointerEvents="box-none">
        <Segmented
          value={mode}
          onChange={setMode}
          style={styles.toggle}
          options={[
            { value: 'list', label: 'Список', icon: <ListIcon size={18} color={mode === 'list' ? colors.deepInk : colors.textMuted} /> },
            { value: 'map', label: 'Карта', icon: <MapIcon size={18} color={mode === 'map' ? colors.deepInk : colors.textMuted} /> },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { backgroundColor: colors.bgCream, paddingBottom: 6, zIndex: 2 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  capsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingLeft: 16,
    paddingRight: 8,
    minHeight: 58,
    ...shadow.softNative,
  },
  input: { fontFamily: font.semibold, fontSize: 15, color: colors.deepInk, padding: 0, margin: 0, minHeight: 22 },
  filterBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSand,
  },
  filterBadge: { position: 'absolute', top: 6, right: 6, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.deepInk, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  filterBadgeText: { color: '#FFFFFF', fontFamily: font.bold, fontSize: 11, lineHeight: 14 },
  categories: { paddingHorizontal: 12, paddingTop: 14, paddingBottom: 6, gap: 6 },
  category: { alignItems: 'center', gap: 8, paddingHorizontal: 6, minWidth: 84, minHeight: HIT },
  categoryCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: colors.deepInk,
    shadowOpacity: 0.1,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  categoryCircleActive: {
    borderColor: 'rgba(0,168,150,0.25)',
    shadowColor: colors.oceanTeal,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
  categoryText: { fontFamily: font.medium, fontSize: 13, color: colors.deepInk },
  welcome: { flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 6, alignItems: 'flex-start' },
  banner: { height: 196, borderRadius: radius.card, overflow: 'hidden', marginTop: 12, justifyContent: 'space-between' },
  bannerContent: { padding: 18, gap: 4 },
  collections: { paddingHorizontal: 14, paddingBottom: 14, gap: 8 },
  collection: { backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' },
  resultsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 18, marginBottom: 10 },
  toggleWrap: { position: 'absolute', bottom: 14, left: 0, right: 0, alignItems: 'center' },
  toggle: { width: 240, ...shadow.softNative, shadowOpacity: 0.16 },
});
