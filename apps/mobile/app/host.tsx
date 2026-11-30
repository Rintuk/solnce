import { bookingRequests, conversationIdForProperty, formatNumber, formatPrice, formatRange, getProperty, guestsLabel, hostPerformance, hostPropertyIds, hostStatsByPeriod, plural } from '@solnce/api-client';
import type { BookingStatus, Period } from '@solnce/types';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnalyticsIcon, BackIcon, CalendarIcon, ChatToneIcon, CheckIcon, EyeIcon, StarIcon, TrendUpIcon } from '@/components/icons';
import { PhotoArt } from '@/components/PhotoArt';
import { Text } from '@/components/Text';
import { ViewsChart } from '@/components/ViewsChart';
import { Avatar, Button, Card, IconButton, ProgressBar, SectionTitle, Segmented, Tag } from '@/components/ui';
import { colors, font } from '@/constants/theme';
import { useApp } from '@/context/AppState';

const PERIODS: { value: Period; label: string }[] = [
  { value: '7d', label: '7 дней' },
  { value: '30d', label: '30 дней' },
  { value: 'season', label: 'Сезон' },
  { value: 'year', label: 'Год' },
];

/** Запрос на бронь в панели хозяина: созданный в приложении (AppState) или тестовый из api-client */
type HostRequest = {
  id: string;
  source: 'app' | 'demo';
  propertyId: string;
  guestName: string;
  dates: string;
  guests: string;
  total: number;
  message?: string;
  flexDays?: number;
  status: BookingStatus;
};

function pct(v: number) {
  return `${v > 0 ? '+' : ''}${v.toString().replace('.', ',')}%`;
}

function signed(v: number) {
  return `${v > 0 ? '+' : ''}${v}`;
}

export default function HostScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, setRole, bookings, updateBookingStatus } = useApp();
  const [period, setPeriod] = useState<Period>('30d');
  const [demoStatus, setDemoStatus] = useState<Record<string, BookingStatus>>({});
  const stats = hostStatsByPeriod[period];
  const maxViews = Math.max(0, ...hostPerformance.map((h) => h.views));
  const requests: HostRequest[] = [
    ...bookings.map<HostRequest>((b) => ({
      id: b.id,
      source: 'app',
      propertyId: b.propertyId,
      guestName: b.guestName ?? 'Гость',
      dates: formatRange(b.checkIn, b.checkOut),
      guests: guestsLabel(b.guests.adults, b.guests.children, b.guests.pets),
      total: b.total,
      message: b.message,
      flexDays: b.flexDays,
      status: b.status,
    })),
    ...bookingRequests.map<HostRequest>((r) => ({
      id: r.id,
      source: 'demo',
      propertyId: r.propertyId,
      guestName: r.guestName,
      dates: r.dates,
      guests: r.guests,
      total: r.total,
      message: r.message,
      status: demoStatus[r.id] ?? 'pending',
    })),
  ];
  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  const toGuest = () => {
    setRole('guest');
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };

  const setStatus = (r: HostRequest, status: BookingStatus) => {
    Haptics.notificationAsync(status === 'confirmed' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (r.source === 'app') updateBookingStatus(r.id, status);
    else setDemoStatus((m) => ({ ...m, [r.id]: status }));
  };

  /** Отмена — только после подтверждения, чтобы не нажать случайно */
  const askCancel = (r: HostRequest) => {
    const confirmed = r.status === 'confirmed';
    Alert.alert(
      confirmed ? 'Отменить бронь?' : 'Отменить запрос?',
      `${r.guestName}, ${r.dates}. Гость увидит, что вы отменили ${confirmed ? 'бронь' : 'запрос'}.`,
      [
        { text: 'Назад', style: 'cancel' },
        { text: confirmed ? 'Отменить бронь' : 'Отменить запрос', style: 'destructive', onPress: () => setStatus(r, 'cancelled') },
      ],
    );
  };

  const writeGuest = (r: HostRequest) => router.push({ pathname: '/chat/[id]', params: { id: conversationIdForProperty(r.propertyId) } });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgCream }}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <IconButton label="Назад" onPress={toGuest}>
          <BackIcon size={24} />
        </IconButton>
        <Avatar initials={user.initials} size={40} />
        <View style={{ flex: 1 }}>
          <Text variant="title">Здравствуйте, {user.name}!</Text>
          <Text variant="small">Панель хозяина · {hostPropertyIds.length} {plural(hostPropertyIds.length, ['объект', 'объекта', 'объектов'])}</Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
        <Segmented
          value="host"
          onChange={(v) => v === 'guest' && toGuest()}
          options={[
            { value: 'guest', label: 'Гость' },
            { value: 'host', label: 'Хозяин' },
          ]}
        />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 14 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {PERIODS.map((p) => {
            const on = p.value === period;
            return (
              <Pressable key={p.value} onPress={() => setPeriod(p.value)} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.period, on ? styles.periodOn : null]}>
                {on ? <CalendarIcon size={16} color="#FFFFFF" /> : null}
                <Text variant="label" color={on ? '#FFFFFF' : colors.deepInk} style={{ fontSize: 13 }}>
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card style={{ flex: 1, gap: 6 }}>
            <View style={styles.kpiHead}>
              <EyeIcon size={18} color={colors.tealText} />
              <Text variant="caption">Просмотры</Text>
            </View>
            <Text style={styles.kpi}>{formatNumber(stats.views)}</Text>
            <Delta label={pct(stats.viewsDelta)} />
          </Card>
          <Card style={{ flex: 1, gap: 6 }}>
            <View style={styles.kpiHead}>
              <ChatToneIcon size={18} />
              <Text variant="caption">Запросы</Text>
            </View>
            <Text style={styles.kpi}>{stats.requests}</Text>
            <Delta label={signed(stats.requestsDelta)} />
          </Card>
        </View>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card style={{ flex: 1, gap: 6 }}>
            <Text variant="caption">Ответили на запросы</Text>
            <Text style={styles.kpi}>{stats.responseRate}%</Text>
            <ProgressBar value={stats.responseRate} />
          </Card>
          <Card style={{ flex: 1, gap: 6 }}>
            <Text variant="caption">Рейтинг</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <StarIcon size={18} />
              <Text style={styles.kpi}>{stats.guestRating.toString().replace('.', ',')}</Text>
            </View>
            <Text variant="small">оценка гостей</Text>
          </Card>
        </View>

        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <AnalyticsIcon size={24} />
            <View style={{ flex: 1 }}>
              <Text variant="title">Просмотры объявлений</Text>
              <Text variant="small">Нажмите на столбец, чтобы увидеть просмотры и запросы</Text>
            </View>
          </View>
          <ViewsChart key={period} data={stats.chart} />
        </Card>

        <SectionTitle title="Эффективность объектов" style={{ marginTop: 6, marginBottom: 0 }} />
        {hostPerformance.map((h) => {
          const p = getProperty(h.propertyId);
          if (!p) return null;
          return (
            <Card key={h.propertyId} style={styles.perf}>
              <PhotoArt uri={p.images?.[0]} tone={p.photos[0]} caption={false} variant={2} style={styles.perfPhoto} />
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text variant="label" style={{ flex: 1 }} numberOfLines={1}>
                    {p.title}
                  </Text>
                  <StarIcon size={13} />
                  <Text variant="label" style={{ fontSize: 13 }}>
                    {p.rating.toFixed(2).replace('.', ',')}
                  </Text>
                </View>
                <Text variant="small">
                  {formatNumber(h.views)} {plural(h.views, ['просмотр', 'просмотра', 'просмотров'])} · {h.requests} {plural(h.requests, ['запрос', 'запроса', 'запросов'])} · {p.reviewsCount} {plural(p.reviewsCount, ['отзыв', 'отзыва', 'отзывов'])}
                </Text>
                <ProgressBar value={maxViews ? (h.views / maxViews) * 100 : 0} height={6} />
              </View>
            </Card>
          );
        })}

        <SectionTitle title={`Запросы на бронь${pendingCount ? ` (${pendingCount})` : ''}`} style={{ marginTop: 6, marginBottom: 0 }} />
        {requests.map((r) => {
          const p = getProperty(r.propertyId);
          return (
            <Card key={r.id} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Avatar initials={r.guestName[0]} size={40} tone="teal" />
                <View style={{ flex: 1 }}>
                  <Text variant="title">{r.guestName}</Text>
                  <Text variant="small">
                    {p?.title} · {r.dates}
                  </Text>
                </View>
                <Text variant="label">≈ {formatPrice(r.total)}</Text>
              </View>
              <Text variant="caption">
                {r.guests}
                {r.flexDays ? ` · даты ±${r.flexDays} ${plural(r.flexDays, ['день', 'дня', 'дней'])}` : ' · точные даты'}
              </Text>
              {r.message ? (
                <View style={styles.quote}>
                  <Text variant="body" style={{ fontSize: 14 }}>
                    «{r.message}»
                  </Text>
                </View>
              ) : null}
              {r.status === 'pending' ? (
                <>
                  <Text variant="small">Договоритесь с гостем в чате, затем подтвердите бронь</Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Button title="Подтвердить бронь" size="sm" variant="dark" style={{ flex: 1 }} onPress={() => setStatus(r, 'confirmed')} />
                    <Button title="Отменить" size="sm" variant="secondary" style={{ flex: 1 }} onPress={() => askCancel(r)} />
                  </View>
                  <Button title="Написать гостю" size="sm" variant="ghost" icon={<ChatToneIcon size={18} />} onPress={() => writeGuest(r)} />
                </>
              ) : r.status === 'confirmed' ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <View style={styles.confirmed}>
                    <CheckIcon size={16} color={colors.tealText} strokeWidth={2.6} />
                    <Text variant="label" color={colors.tealText}>
                      Бронь подтверждена
                    </Text>
                  </View>
                  <View style={{ flex: 1 }} />
                  <Pressable onPress={() => askCancel(r)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
                    <Text variant="small" color={colors.textMuted} style={{ textDecorationLine: 'underline' }}>
                      Отменить бронь
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Tag label="Отменено" tone="coral" />
              )}
            </Card>
          );
        })}

        <Button
          title="Синхронизация календаря (iCal)"
          variant="secondary"
          icon={<CalendarIcon size={18} />}
          onPress={() => Alert.alert('Синхронизация календаря', 'Импорт и экспорт iCal с Airbnb и Booking появится на этапе подключения бэкенда.')}
        />
      </ScrollView>
    </View>
  );
}

function Delta({ label }: { label: string }) {
  return (
    <View style={styles.delta}>
      <TrendUpIcon size={14} color={colors.tealText} />
      <Text variant="small" color={colors.tealText} style={{ fontFamily: font.semibold }}>
        {label}
      </Text>
      <Text variant="small">к прошлому периоду</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingBottom: 10 },
  period: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 16, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSand },
  periodOn: { backgroundColor: colors.deepInk, borderColor: colors.deepInk },
  kpiHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kpi: { fontFamily: font.bold, fontSize: 22, lineHeight: 28, color: colors.deepInk },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  perf: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  perfPhoto: { width: 64, height: 64, borderRadius: 12 },
  quote: { backgroundColor: colors.bgCream, borderRadius: 12, padding: 12 },
  confirmed: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.tealSoft, borderRadius: 999, paddingHorizontal: 12, minHeight: 36 },
});
