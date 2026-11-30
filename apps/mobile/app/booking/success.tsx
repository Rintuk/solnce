import { conversationIdForProperty, formatPrice, formatRange, getExperience, getProperty, guestsLabel, plural } from '@solnce/api-client';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckIcon } from '@/components/icons';
import { PhotoArt } from '@/components/PhotoArt';
import { Text } from '@/components/Text';
import { Button, Card, Divider } from '@/components/ui';
import { colors } from '@/constants/theme';
import { useApp } from '@/context/AppState';

export default function BookingSuccessScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { bookings } = useApp();
  const booking = bookings.find((b) => b.id === bookingId);
  const property = booking ? getProperty(booking.propertyId) : undefined;
  const scale = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    Animated.spring(scale, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start();
  }, [scale]);

  const goTrips = () => {
    router.dismissAll();
    router.navigate('/trips');
  };

  const openChat = () => {
    if (!booking) return;
    router.replace({ pathname: '/chat/[id]', params: { id: conversationIdForProperty(booking.propertyId), from: 'booking' } });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bgCream }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, gap: 18 }}>
      <View style={{ alignItems: 'center', gap: 12 }}>
        <Animated.View style={[styles.badge, { transform: [{ scale }] }]}>
          <CheckIcon size={44} color="#FFFFFF" strokeWidth={2.6} />
        </Animated.View>
        <Text variant="h1" align="center" accessibilityRole="header">
          Запрос отправлен!
        </Text>
        <Text variant="body" color={colors.textMuted} align="center">
          Хозяин ответит в чате — обычно в течение часа. После подтверждения инструкция по заселению появится во вкладке «Поездки».
        </Text>
      </View>

      {booking && property ? (
        <Card padded={false} style={{ overflow: 'hidden' }}>
          <PhotoArt uri={property.images?.[0]} tone={property.photos[0]} variant={1} style={{ height: 150 }} caption="Ждём ответа хозяина" />
          <View style={{ padding: 16, gap: 8 }}>
            <Text variant="h3">{property.title}</Text>
            <Row label="Даты" value={formatRange(booking.checkIn, booking.checkOut)} />
            <Row label="Гости" value={guestsLabel(booking.guests.adults, booking.guests.children, booking.guests.pets)} />
            {booking.flexDays ? <Row label="Гибкие даты" value={`±${booking.flexDays} ${plural(booking.flexDays, ['день', 'дня', 'дней'])}`} /> : null}
            {booking.experienceIds.length ? <Row label="Впечатления" value={booking.experienceIds.map((e) => getExperience(e)?.title).join(', ')} /> : null}
            <Divider style={{ marginVertical: 4 }} />
            <View style={{ flexDirection: 'row' }}>
              <Text variant="title" style={{ flex: 1 }}>
                Ориентировочно
              </Text>
              <Text variant="price">≈ {formatPrice(booking.total)}</Text>
            </View>
            <Text variant="small">Оплата напрямую хозяину при заселении. Бронирование бесплатно.</Text>
          </View>
        </Card>
      ) : null}

      {booking ? <Button title="Открыть чат с хозяином" onPress={openChat} full /> : null}
      <Button title="К поездкам" variant={booking ? 'secondary' : 'primary'} onPress={goTrips} full />
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Text variant="caption" style={{ width: 100 }}>
        {label}
      </Text>
      <Text variant="body" style={{ flex: 1, fontSize: 14 }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.tealText, alignItems: 'center', justifyContent: 'center' },
});
