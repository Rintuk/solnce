import { approxLocation, formatPrice } from '@solnce/api-client';
import type { Property } from '@solnce/types';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { MapWebView, type NativeMapPin } from '@/components/MapWebView';
import { MiniPropertyCard } from '@/components/PropertyCard';
import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';

/** Карта поиска: OpenStreetMap, метки с ценой в районе объекта (точный адрес — после брони) */
export function SearchMap({ properties, bottomInset = 0 }: { properties: Property[]; bottomInset?: number }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const slide = useRef(new Animated.Value(0)).current;
  const selected = properties.find((p) => p.id === selectedId) ?? null;

  const pins = useMemo<NativeMapPin[]>(
    () =>
      properties.map((p) => {
        const loc = approxLocation(p);
        return { id: p.id, lat: loc.lat, lng: loc.lng, label: formatPrice(p.pricePerNight) };
      }),
    [properties],
  );

  useEffect(() => {
    Animated.spring(slide, { toValue: selected ? 1 : 0, useNativeDriver: true, friction: 9, tension: 70 }).start();
  }, [selected, slide]);

  useEffect(() => {
    if (selectedId && !properties.some((p) => p.id === selectedId)) setSelectedId(null);
  }, [properties, selectedId]);

  return (
    <View style={styles.wrap}>
      <MapWebView
        pins={pins}
        selected={selectedId}
        onSelect={setSelectedId}
        bottomPad={bottomInset + 120}
        style={StyleSheet.absoluteFill}
        accessibilityLabel="Карта вариантов"
      />

      <View style={styles.legend} pointerEvents="none">
        <Text variant="small" color={colors.deepInk}>
          Метки показывают район · точный адрес после бронирования
        </Text>
      </View>

      {selected ? (
        <Animated.View
          style={[
            styles.sheet,
            { bottom: bottomInset + 12, opacity: slide, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [140, 0] }) }] },
          ]}
        >
          <MiniPropertyCard property={selected} onClose={() => setSelectedId(null)} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, overflow: 'hidden', backgroundColor: '#F6F1E7' },
  legend: { position: 'absolute', top: 10, alignSelf: 'center', backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  sheet: { position: 'absolute', left: 16, right: 16 },
});
