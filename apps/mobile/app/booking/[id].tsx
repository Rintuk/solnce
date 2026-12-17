import {
  conversationIdForProperty,
  formatRange,
  fromISODate,
  formatPrice,
  getBlockedDates,
  getExperience,
  getProperty,
  guestsLabel,
  plural,
  quote,
  rangeIsFree,
  startOfToday,
  suggestDates,
  toISODate,
} from '@solnce/api-client';
import type { ExperienceId } from '@solnce/types';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { BookingCalendar } from '@/components/BookingCalendar';
import { ExperienceIcon } from '@/components/domainIcons';
import { BackIcon, ChevronRightIcon, InfoIcon } from '@/components/icons';
import { PhotoArt } from '@/components/PhotoArt';
import { TactileButton } from '@/components/TactileButton';
import { Text } from '@/components/Text';
import { Button, Card, Chip, Counter, Divider, IconButton, ScreenHeader, StickyFooter } from '@/components/ui';
import { colors, font } from '@/constants/theme';
import { nowTime } from '@/constants/chat';
import { useApp } from '@/context/AppState';

const FLEX = [0, 1, 3, 7] as const;

export default function BookingScreen() {
  const { id, exp } = useLocalSearchParams<{ id: string; exp?: string }>();
  const router = useRouter();
  const { addBooking, addMessage } = useApp();
  const property = getProperty(id);

  const initial = useMemo(() => (property ? suggestDates(property.id) : null), [property]);
  const [checkIn, setCheckIn] = useState<string | null>(initial?.checkIn ?? null);
  const [checkOut, setCheckOut] = useState<string | null>(initial?.checkOut ?? null);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [pets, setPets] = useState(0);
  const [flex, setFlex] = useState<number>(0);
  const [experienceIds, setExperienceIds] = useState<ExperienceId[]>(() =>
    (exp ? exp.split(',') : []).filter((e): e is ExperienceId => !!getExperience(e)),
  );
  const [message, setMessage] = useState('');

  const today = toISODate(startOfToday());
  const [monthOffset, setMonthOffset] = useState(() => {
    if (!initial) return 0;
    const t = startOfToday();
    const ci = fromISODate(initial.checkIn);
    return Math.max(0, (ci.getFullYear() - t.getFullYear()) * 12 + ci.getMonth() - t.getMonth());
  });
  const blocked = useMemo(() => (property ? getBlockedDates(property.id) : new Set<string>()), [property]);

  if (!property || !initial) {
    return (
      <View style={{ flex: 1 }}>
        <ScreenHeader title="Запрос на бронь" />
        <View style={{ padding: 24, gap: 12 }}>
          <Text variant="h2">Объект не найден</Text>
          <Button title="К поиску" onPress={() => router.replace('/')} />
        </View>
      </View>
    );
  }

  const t = startOfToday();
  const months = [0, 1].map((i) => {
    const d = new Date(t.getFullYear(), t.getMonth() + monthOffset + i, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const ready = !!checkIn && !!checkOut;
  const guests = { adults, children, pets };
  const q = ready ? quote(property, checkIn, checkOut, { experienceIds, guests }) : null;

  const onSelect = (iso: string) => {
    Haptics.selectionAsync().catch(() => {});
    setRangeError(null);
    if (!checkIn || (checkIn && checkOut)) {
      setCheckIn(iso);
      setCheckOut(null);
      return;
    }
    if (iso <= checkIn) {
      setCheckIn(iso);
      return;
    }
    if (!rangeIsFree(property.id, checkIn, iso)) {
      setRangeError('В выбранном диапазоне есть занятые даты. Выберите другие даты выезда.');
      setCheckIn(iso);
      return;
    }
    setCheckOut(iso);
  };

  const confirm = () => {
    if (!q || !checkIn || !checkOut) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const b = addBooking({
      propertyId: property.id,
      checkIn,
      checkOut,
      guests,
      total: q.total,
      experienceIds,
      message: message.trim() || undefined,
      flexDays: flex,
    });
    // Запрос уходит хозяину сообщением в чат — там он его и подтвердит
    const note = message.trim();
    const summary = `Запрос на бронь: ${formatRange(checkIn, checkOut)}, ${guestsLabel(adults, children, pets)}${flex ? `, даты ±${flex} ${plural(flex, ['день', 'дня', 'дней'])}` : ''}.`;
    addMessage(conversationIdForProperty(property.id), { id: `m-${b.id}`, from: 'me', text: note ? `${summary}\n${note}` : summary, time: nowTime() });
    router.replace({ pathname: '/booking/success', params: { bookingId: b.id } });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bgCream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title="Запрос на бронь" subtitle={property.title} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 160, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Card style={styles.summary}>
          <PhotoArt uri={property.images?.[0]} tone={property.photos[0]} variant={property.id.length} caption={false} style={styles.thumb} />
          <View style={{ flex: 1 }}>
            <Text variant="h3" numberOfLines={2}>
              {property.title}
            </Text>
            <Text variant="caption">
              {property.city} · {formatPrice(property.pricePerNight)} / сутки
            </Text>
          </View>
        </Card>

        <Card>
          <View style={styles.monthNav}>
            <IconButton label="Предыдущие месяцы" onPress={() => setMonthOffset((m) => Math.max(0, m - 1))} style={monthOffset === 0 ? { opacity: 0.3 } : null}>
              <BackIcon size={20} />
            </IconButton>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text variant="label">{ready ? formatRange(checkIn, checkOut) : checkIn ? 'Выберите дату выезда' : 'Выберите дату заезда'}</Text>
              {q ? (
                <Text variant="small">
                  {q.nights} {plural(q.nights, ['сутки', 'суток', 'суток'])}
                </Text>
              ) : null}
            </View>
            <IconButton label="Следующие месяцы" onPress={() => setMonthOffset((m) => Math.min(2, m + 1))} style={monthOffset >= 2 ? { opacity: 0.3 } : null}>
              <ChevronRightIcon size={20} />
            </IconButton>
          </View>
          <BookingCalendar property={property} months={months} blocked={blocked} today={today} checkIn={checkIn} checkOut={checkOut} onSelect={onSelect} />
          {rangeError ? (
            <View style={styles.error}>
              <InfoIcon size={18} color={colors.danger} />
              <Text variant="caption" color={colors.danger} style={{ flex: 1 }}>
                {rangeError}
              </Text>
            </View>
          ) : null}
          <Text variant="label" style={{ marginTop: 16, marginBottom: 8 }}>
            Гибкие даты
          </Text>
          <View style={styles.chips}>
            {FLEX.map((f) => (
              <Chip key={f} label={f === 0 ? 'Точные даты' : `±${f} ${plural(f, ['день', 'дня', 'дней'])}`} selected={flex === f} onPress={() => setFlex(f)} />
            ))}
          </View>
        </Card>

        <Card>
          <Text variant="h3" style={{ marginBottom: 4 }}>
            Гости
          </Text>
          <Text variant="caption">Максимум {property.guestsMax} {plural(property.guestsMax, ['гость', 'гостя', 'гостей'])}</Text>
          <Counter label="Взрослые" hint="от 13 лет" value={adults} min={1} max={Math.max(1, property.guestsMax - children)} onChange={setAdults} />
          <Divider />
          <Counter label="Дети" hint="2–12 лет" value={children} min={0} max={property.guestsMax - adults} onChange={setChildren} />
          <Divider />
          <Counter label="Питомцы" hint="по согласованию с хозяином" value={pets} min={0} max={2} onChange={setPets} />
        </Card>

        {property.experiences.length ? (
          <Card>
            <Text variant="h3" style={{ marginBottom: 10 }}>
              Впечатления к поездке
            </Text>
            <View style={styles.chips}>
              {property.experiences.map((eid) => {
                const e = getExperience(eid);
                if (!e) return null;
                const on = experienceIds.includes(eid);
                return (
                  <Chip
                    key={eid}
                    label={`${e.title} · ${formatPrice(e.price)}`}
                    selected={on}
                    icon={<ExperienceIcon id={eid} size={18} />}
                    onPress={() => setExperienceIds((prev) => (on ? prev.filter((x) => x !== eid) : [...prev, eid]))}
                  />
                );
              })}
            </View>
          </Card>
        ) : null}

        <Card>
          <Text variant="h3" style={{ marginBottom: 10 }}>
            Ориентировочная стоимость
          </Text>
          {q ? (
            <View style={{ gap: 8 }}>
              <Line label={`${formatPrice(Math.round(q.accommodation / q.nights))} × ${q.nights} ${plural(q.nights, ['сутки', 'суток', 'суток'])}`} value={formatPrice(q.accommodation)} hint="средняя цена с учётом тарифов по дням" />
              <Line label="Уборка" value={formatPrice(q.cleaning)} />
              {q.experiences ? <Line label="Впечатления" value={formatPrice(q.experiences)} /> : null}
              <Divider style={{ marginVertical: 4 }} />
              <View style={styles.line}>
                <Text variant="title" style={{ flex: 1 }}>
                  Итого
                </Text>
                <Text variant="price">≈ {formatPrice(q.total)}</Text>
              </View>
              <View style={styles.note}>
                <InfoIcon size={18} color={colors.tealText} />
                <Text variant="caption" color={colors.tealText} style={{ flex: 1 }}>
                  Оплата напрямую хозяину при заселении. Бронирование бесплатно.
                </Text>
              </View>
            </View>
          ) : (
            <Text variant="caption">Выберите даты заезда и выезда, чтобы увидеть стоимость.</Text>
          )}
        </Card>

        <Card>
          <Text variant="h3" style={{ marginBottom: 8 }}>
            Сообщение хозяину
          </Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Расскажите, кто едет и во сколько планируете заезд"
            placeholderTextColor={colors.textMuted}
            multiline
            style={styles.textarea}
            accessibilityLabel="Сообщение хозяину"
          />
        </Card>
      </ScrollView>

      <StickyFooter>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
          <View style={{ flex: 1 }}>
            <Text variant="price">{q ? `≈ ${formatPrice(q.total)}` : '—'}</Text>
            <Text variant="small">{ready ? `${formatRange(checkIn, checkOut)} · ${adults + children} ${plural(adults + children, ['гость', 'гостя', 'гостей'])}` : 'Даты не выбраны'}</Text>
          </View>
        </View>
        <TactileButton
          title="Отправить запрос"
          disabled={!q}
          onPress={confirm}
          accessibilityLabel={q ? `Отправить запрос хозяину, ориентировочно ${formatPrice(q.total)}` : 'Отправить запрос хозяину'}
        />
      </StickyFooter>
    </KeyboardAvoidingView>
  );
}

function Line({ label, value, hint, accent }: { label: string; value: string; hint?: string; accent?: boolean }) {
  return (
    <View style={styles.line}>
      <View style={{ flex: 1 }}>
        <Text variant="body" style={{ fontSize: 14 }}>
          {label}
        </Text>
        {hint ? <Text variant="small">{hint}</Text> : null}
      </View>
      <Text variant="label" style={accent ? { color: colors.tealText, fontFamily: font.bold } : null}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  thumb: { width: 72, height: 72, borderRadius: 14 },
  monthNav: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, marginHorizontal: -8 },
  error: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 12, backgroundColor: '#FDECEC', borderRadius: 12, padding: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.tealSoft, borderRadius: 14, padding: 12, marginTop: 4 },
  textarea: {
    minHeight: 92,
    borderWidth: 1,
    borderColor: colors.borderSand,
    borderRadius: 12,
    padding: 12,
    fontFamily: font.regular,
    fontSize: 15,
    color: colors.deepInk,
    textAlignVertical: 'top',
    backgroundColor: colors.bgCream,
  },
});
