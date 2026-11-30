import { conversations, daysUntil, formatPrice, formatRange, getHost, getProperty, getUpcomingTrip, guestsLabel, plural } from '@solnce/api-client';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Alert, LayoutAnimation, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ChatToneIcon, CheckIcon, ChevronDownIcon, ClockIcon, CopyIcon, HomeIcon, PinIcon, RouteIcon, SparkleIcon, WifiIcon } from '@/components/icons';
import { PhotoArt } from '@/components/PhotoArt';
import { Text } from '@/components/Text';
import { Avatar, Button, Card, SectionTitle, TabTitle, Tag } from '@/components/ui';
import { colors, font, HIT } from '@/constants/theme';
import { useApp } from '@/context/AppState';

export default function TripsScreen() {
  const router = useRouter();
  const { bookings } = useApp();
  const trip = useMemo(() => getUpcomingTrip(), []);
  const property = getProperty(trip.propertyId)!;
  const host = getHost(property.hostId);
  const days = daysUntil(trip.checkIn);
  const [copied, setCopied] = useState(false);
  const chatId = conversations.find((c) => c.propertyId === property.id)?.id ?? property.id;

  const copyWifi = async () => {
    await Clipboard.setStringAsync(trip.wifiPassword);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const countdown = days > 0 ? `До поездки ${plural(days, ['остался', 'осталось', 'осталось'])} ${days} ${plural(days, ['день', 'дня', 'дней'])}` : days === 0 ? 'Заезд сегодня!' : 'Вы уже на отдыхе';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bgCream }} contentContainerStyle={{ paddingBottom: 32 }}>
      <TabTitle title="Моя поездка" subtitle={`${property.city} · ${formatRange(trip.checkIn, trip.checkOut)}`} />
      <View style={{ paddingHorizontal: 16, gap: 14 }}>
        <View style={styles.countdown} accessibilityRole="text">
          <ClockIcon size={18} color="#7A5A16" />
          <Text variant="label" color="#7A5A16">
            {countdown}
          </Text>
        </View>

        <Card padded={false} style={{ overflow: 'hidden' }}>
          <Pressable onPress={() => router.push({ pathname: '/property/[id]', params: { id: property.id } })} accessibilityRole="button" accessibilityLabel={`Открыть объект ${property.title}`}>
            <PhotoArt uri={property.images?.[0]} tone={property.photos[0]} variant={1} style={{ height: 160 }} />
            <View style={{ padding: 16, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text variant="h3" style={{ flex: 1 }}>
                  {property.title}
                </Text>
                <Tag label="Подтверждено" />
              </View>
              <Text variant="caption">
                {formatRange(trip.checkIn, trip.checkOut)} · {guestsLabel(trip.guests.adults, trip.guests.children, trip.guests.pets)}
              </Text>
              <Text variant="caption">
                Заезд с {trip.checkInTime}, выезд до {trip.checkOutTime}
              </Text>
            </View>
          </Pressable>
        </Card>

        <Accordion icon={<RouteIcon size={22} />} title="Как добраться" subtitle="Адрес, офлайн-карта, трансфер">
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
            <PinIcon size={18} color={colors.textMuted} />
            <Text variant="body" style={{ flex: 1, fontSize: 14 }}>
              {trip.address}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Button title="Офлайн-карта" variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => Alert.alert('Офлайн-карта', 'Карта района загружена на устройство и откроется без интернета после подключения картографического сервиса.')} />
            <Button title="Заказать трансфер" size="sm" style={{ flex: 1 }} onPress={() => Alert.alert('Трансфер', 'Запрос на трансфер из аэропорта отправлен хозяину. Он подтвердит время в чате.')} />
          </View>
        </Accordion>

        <Accordion icon={<WifiIcon size={22} />} title="Гид по дому и Wi-Fi" subtitle="Пароль, правила, выезд" initiallyOpen>
          <View style={styles.wifi}>
            <View style={{ flex: 1 }}>
              <Text variant="small">Сеть</Text>
              <Text variant="label">{trip.wifiName}</Text>
              <Text variant="small" style={{ marginTop: 6 }}>
                Пароль
              </Text>
              <Text variant="label" style={{ fontFamily: font.bold, letterSpacing: 0.5 }}>
                {trip.wifiPassword}
              </Text>
            </View>
            <Pressable onPress={copyWifi} accessibilityRole="button" accessibilityLabel="Скопировать пароль Wi-Fi" style={[styles.copy, copied ? { backgroundColor: colors.tealSoft, borderColor: colors.oceanTeal } : null]}>
              {copied ? <CheckIcon size={18} color={colors.tealText} /> : <CopyIcon size={18} />}
              <Text variant="label" color={copied ? colors.tealText : colors.deepInk} style={{ fontSize: 13 }}>
                {copied ? 'Скопировано' : 'Копировать'}
              </Text>
            </Pressable>
          </View>
          <Text variant="label" style={{ marginTop: 14, marginBottom: 6 }}>
            Правила дома
          </Text>
          {trip.houseRules.map((r) => (
            <View key={r} style={{ flexDirection: 'row', gap: 8, paddingVertical: 3 }}>
              <View style={styles.bullet} />
              <Text variant="body" style={{ flex: 1, fontSize: 14 }}>
                {r}
              </Text>
            </View>
          ))}
          <Text variant="caption" style={{ marginTop: 8 }}>
            При выезде: закройте окна, оставьте ключи на столе и напишите хозяину в чат.
          </Text>
        </Accordion>

        <Pressable onPress={() => router.push({ pathname: '/chat/[id]', params: { id: chatId } })} accessibilityRole="button" style={[styles.rowCard]}>
          <Avatar initials={host?.initials ?? 'Х'} size={44} />
          <View style={{ flex: 1 }}>
            <Text variant="title">Связаться с хозяином</Text>
            <Text variant="caption">
              {host?.name} · {host?.responseTime}
            </Text>
          </View>
          <ChatToneIcon size={26} />
        </Pressable>

        <Accordion icon={<SparkleIcon size={22} />} title="Рекомендации хозяина" subtitle="Кафе, серф-споты, прокат" initiallyOpen>
          {trip.recommendations.map((r, i) => (
            <View key={r.title} style={[styles.rec, i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderSand } : null]}>
              <View style={styles.recNum}>
                <Text variant="label" color={colors.tealText}>
                  {i + 1}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="label">{r.title}</Text>
                <Text variant="caption">{r.note}</Text>
              </View>
            </View>
          ))}
        </Accordion>

        {bookings.length ? (
          <View style={{ marginTop: 10 }}>
            <SectionTitle title="Мои запросы" />
            <View style={{ gap: 10 }}>
              {bookings.map((b) => {
                const p = getProperty(b.propertyId);
                if (!p) return null;
                return (
                  <Pressable key={b.id} onPress={() => router.push({ pathname: '/property/[id]', params: { id: p.id } })} accessibilityRole="button" style={styles.rowCard}>
                    <PhotoArt uri={p.images?.[0]} tone={p.photos[0]} caption={false} style={{ width: 64, height: 64, borderRadius: 12 }} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="label">{p.title}</Text>
                      <Text variant="caption">
                        {formatRange(b.checkIn, b.checkOut)} · ≈ {formatPrice(b.total)}
                      </Text>
                      {b.status === 'pending' ? <Tag label="Ждёт ответа хозяина" tone="sand" /> : b.status === 'confirmed' ? <Tag label="Подтверждено" /> : <Tag label="Отменено" tone="coral" />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <HomeIcon size={26} color={colors.tealText} />
            <View style={{ flex: 1 }}>
              <Text variant="label">Планируете ещё одну поездку?</Text>
              <Text variant="caption">Новые запросы появятся здесь.</Text>
            </View>
            <Button title="Найти" size="sm" variant="secondary" onPress={() => router.navigate('/')} />
          </Card>
        )}
      </View>
    </ScrollView>
  );
}

function Accordion({ icon, title, subtitle, children, initiallyOpen }: { icon: ReactNode; title: string; subtitle: string; children: ReactNode; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(!!initiallyOpen);
  return (
    <Card padded={false}>
      <Pressable
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setOpen((v) => !v);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.accHead}
      >
        <View style={styles.accIcon}>{icon}</View>
        <View style={{ flex: 1 }}>
          <Text variant="title">{title}</Text>
          <Text variant="caption">{subtitle}</Text>
        </View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <ChevronDownIcon size={20} color={colors.textMuted} />
        </View>
      </Pressable>
      {open ? <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>{children}</View> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  countdown: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.sandSoft, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, justifyContent: 'center' },
  accHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, minHeight: 64 },
  accIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.bgCream, alignItems: 'center', justifyContent: 'center' },
  wifi: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.bgCream, borderRadius: 14, padding: 14 },
  copy: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.borderSand, backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 12, minHeight: HIT },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.oceanTeal, marginTop: 8 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 14,
    shadowColor: colors.deepInk,
    shadowOpacity: 0.08,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  rec: { flexDirection: 'row', gap: 12, paddingVertical: 10, alignItems: 'center' },
  recNum: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center' },
});
