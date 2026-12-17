import {
  APPROX_RADIUS_M,
  approxLocation,
  circlePolygon,
  conversationIdForProperty,
  formatDistance,
  formatPrice,
  getAmenity,
  getExperience,
  getHost,
  getProperty,
  getReviews,
  plural,
} from '@solnce/api-client';
import type { ExperienceId, Property } from '@solnce/types';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MapWebView } from '@/components/MapWebView';
import { TactileButton } from '@/components/TactileButton';

import { AmenityIcon, ExperienceIcon } from '@/components/domainIcons';
import { AreaIcon, HomeIcon, BackIcon, BathIcon, BedIcon, ChatToneIcon, CheckIcon, CubeIcon, PinIcon, ShareIcon, ShieldIcon, StarIcon, UsersIcon } from '@/components/icons';
import { FavoriteButton, PhotoPager } from '@/components/PropertyCard';
import { Text } from '@/components/Text';
import { Avatar, Button, Card, Divider, IconButton, Rating, SectionTitle, StickyFooter } from '@/components/ui';
import { colors, font, HIT, radius } from '@/constants/theme';

export default function PropertyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const property = getProperty(id);
  const [selectedExp, setSelectedExp] = useState<ExperienceId[]>([]);
  const [showAllText, setShowAllText] = useState(false);

  if (!property) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
        <Text variant="h2">Объект не найден</Text>
        <Button title="Вернуться к поиску" onPress={() => router.replace('/')} />
      </View>
    );
  }

  const host = getHost(property.hostId);
  const reviews = getReviews(property.id);
  const expTotal = selectedExp.reduce((s, e) => s + (getExperience(e)?.price ?? 0), 0);

  const toggleExp = (e: ExperienceId) => setSelectedExp((prev) => (prev.includes(e) ? prev.filter((x) => x !== e) : [...prev, e]));
  const book = () =>
    router.push({ pathname: '/booking/[id]', params: { id: property.id, exp: selectedExp.join(',') } });
  const ask = () => router.push({ pathname: '/chat/[id]', params: { id: conversationIdForProperty(property.id), from: property.id } });

  const facts = [
    { icon: <UsersIcon size={20} color={colors.tealText} />, value: property.guestsMax, label: plural(property.guestsMax, ['гость', 'гостя', 'гостей']) },
    { icon: <HomeIcon size={20} color={colors.tealText} />, value: property.bedrooms, label: plural(property.bedrooms, ['спальня', 'спальни', 'спален']) },
    { icon: <BedIcon size={20} color={colors.tealText} />, value: property.beds, label: plural(property.beds, ['кровать', 'кровати', 'кроватей']) },
    { icon: <BathIcon size={20} color={colors.tealText} />, value: property.baths, label: plural(property.baths, ['ванная', 'ванные', 'ванных']) },
    { icon: <AreaIcon size={20} color={colors.tealText} />, value: property.areaM2, label: 'м²' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgCream }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 170 }}>
        <View>
          <PhotoPager property={property} width={width} height={Math.round(width * 0.82)} captionPosition="top-right" />
          <View style={[styles.topBar, { top: insets.top + 6 }]}>
            <IconButton label="Назад" variant="filled" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
              <BackIcon size={22} />
            </IconButton>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <IconButton label="Поделиться" variant="filled" onPress={() => Share.share({ message: `${property.title} — ${property.city}. Посмотрите в приложении «Солнце и Море».` }).catch(() => {})}>
                <ShareIcon size={20} />
              </IconButton>
              <FavoriteButton id={property.id} title={property.title} />
            </View>
          </View>
          <Pressable
            onPress={() => Alert.alert('360° тур', 'Виртуальный тур и видеообзор появятся, когда хозяин загрузит съёмку объекта.')}
            accessibilityRole="button"
            style={styles.tour}
          >
            <CubeIcon size={18} />
            <Text variant="label" style={{ fontSize: 13 }}>
              360° тур
            </Text>
          </Pressable>
        </View>

        <View style={styles.content}>
          <Text variant="h1">{property.title}</Text>
          <View style={styles.metaRow}>
            <Rating value={property.rating} />
            <Text variant="caption">·</Text>
            <Text variant="label" style={{ textDecorationLine: 'underline' }}>
              {property.reviewsCount} {plural(property.reviewsCount, ['отзыв', 'отзыва', 'отзывов'])}
            </Text>
            <Text variant="caption">·</Text>
            <Text variant="caption">{formatDistance(property.beachDistanceM)}</Text>
          </View>
          <View style={[styles.metaRow, { marginTop: 2 }]}>
            <PinIcon size={16} color={colors.textMuted} />
            <Text variant="caption">
              {property.city}, {property.country}
            </Text>
          </View>

          <View style={styles.facts} accessibilityRole="summary">
            {facts.map((f) => (
              <View key={f.label} style={styles.fact} accessible accessibilityLabel={`${f.value} ${f.label}`}>
                <View style={styles.factMedal}>{f.icon}</View>
                <Text style={styles.factValue}>{f.value}</Text>
                <Text variant="small" align="center" numberOfLines={1}>
                  {f.label}
                </Text>
              </View>
            ))}
          </View>

          {host ? (
            <Card style={styles.hostCard}>
              <Avatar initials={host.initials} size={52} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text variant="title">Хозяин — {host.name}</Text>
                {host.superhost ? <SuperhostBadgeInline /> : null}
                <Text variant="caption">
                  {host.responseTime[0].toUpperCase() + host.responseTime.slice(1)} · {host.languages.join(', ')}
                </Text>
              </View>
            </Card>
          ) : null}

          <Text variant="body" numberOfLines={showAllText ? undefined : 4} style={{ marginTop: 18 }}>
            {property.description}
          </Text>
          <Pressable onPress={() => setShowAllText((v) => !v)} accessibilityRole="button" style={{ minHeight: HIT, justifyContent: 'center', alignSelf: 'flex-start' }}>
            <Text variant="label" style={{ textDecorationLine: 'underline' }}>
              {showAllText ? 'Свернуть' : 'Читать полностью'}
            </Text>
          </Pressable>

          <Divider style={styles.divider} />

          <SectionTitle title="Удобства" />
          <View style={styles.amenities}>
            {property.amenities.map((a) => (
              <View key={a} style={styles.amenity}>
                <AmenityIcon id={a} size={24} />
                <Text variant="body" style={{ flex: 1, fontSize: 14 }}>
                  {getAmenity(a)?.label}
                </Text>
              </View>
            ))}
          </View>

          <Divider style={styles.divider} />

          <SectionTitle title="Развлечения и впечатления рядом" />
          <Text variant="caption" style={{ marginTop: -6, marginBottom: 12 }}>
            Отметьте, что добавить к запросу, — хозяин всё организует.
          </Text>
          <View style={{ gap: 10 }}>
            {property.experiences.map((eid) => {
              const e = getExperience(eid);
              if (!e) return null;
              const on = selectedExp.includes(eid);
              return (
                <Pressable
                  key={eid}
                  onPress={() => toggleExp(eid)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${e.title}, ${formatPrice(e.price)}, ${e.duration}`}
                  style={[styles.exp, on ? styles.expOn : null]}
                >
                  <View style={styles.expIcon}>
                    <ExperienceIcon id={eid} size={24} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="label">{e.title}</Text>
                    <Text variant="caption">
                      {e.duration} · {formatPrice(e.price)} с человека
                    </Text>
                  </View>
                  <View style={[styles.expCheck, on ? styles.expCheckOn : null]}>{on ? <CheckIcon size={16} color="#FFFFFF" strokeWidth={2.6} /> : null}</View>
                </Pressable>
              );
            })}
          </View>
          {selectedExp.length ? (
            <Text variant="label" color={colors.tealText} style={{ marginTop: 10 }}>
              Добавлено к запросу: {selectedExp.length} · от {formatPrice(expTotal)}
            </Text>
          ) : null}

          <Divider style={styles.divider} />

          <SectionTitle title="Район" />
          <NeighbourhoodMap property={property} />
          <Text variant="caption" style={{ marginTop: 8 }}>
            {property.city}: {formatDistance(property.beachDistanceM)}, кафе и прокат рядом. Точный адрес хозяин пришлёт после подтверждения брони.
          </Text>

          <Divider style={styles.divider} />

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <StarIcon size={20} />
            <Text variant="h2">
              {property.rating.toFixed(2).replace('.', ',')} · {property.reviewsCount} {plural(property.reviewsCount, ['отзыв', 'отзыва', 'отзывов'])}
            </Text>
          </View>
          {reviews.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 20 }} style={{ marginHorizontal: -20, paddingLeft: 20 }}>
              {reviews.map((r) => (
                <Card key={r.id} style={{ width: width * 0.72, gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Avatar initials={r.author[0]} size={36} tone="teal" />
                    <View style={{ flex: 1 }}>
                      <Text variant="label">{r.author}</Text>
                      <Text variant="small">{r.date}</Text>
                    </View>
                    <Rating value={r.rating} size={13} />
                  </View>
                  <Text variant="body" style={{ fontSize: 14 }} numberOfLines={5}>
                    {r.text}
                  </Text>
                </Card>
              ))}
            </ScrollView>
          ) : (
            <Card>
              <Text variant="caption">Текстовых отзывов пока нет в приложении — рейтинг рассчитан по {property.reviewsCount} оценкам гостей.</Text>
            </Card>
          )}

          <Divider style={styles.divider} />

          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <ShieldIcon size={24} color={colors.tealText} />
            <View style={{ flex: 1 }}>
              <Text variant="title">{property.freeCancellation ? 'Бесплатная отмена до заезда' : 'Условия отмены — по договорённости с хозяином'}</Text>
              <Text variant="caption">
                {property.instantBook ? 'Хозяин обычно подтверждает запрос в течение часа.' : 'Хозяин подтвердит запрос в чате в течение 24 часов.'} Оплата — напрямую хозяину при заселении.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <StickyFooter>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
          <View style={{ flex: 1 }}>
            <Text variant="price">
              {formatPrice(property.pricePerNight)} <Text variant="caption">/ сутки</Text>
            </Text>
            <Text variant="small">+ уборка {formatPrice(property.cleaningFee)}</Text>
          </View>
          <Rating value={property.rating} count={property.reviewsCount} size={13} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Pressable onPress={ask} accessibilityRole="button" accessibilityLabel="Вопрос хозяину" style={styles.askBtn}>
            <ChatToneIcon size={24} />
          </Pressable>
          <TactileButton title="Забронировать" onPress={book} style={{ flex: 1 }} accessibilityLabel="Забронировать: отправить запрос хозяину" />
        </View>
      </StickyFooter>
    </View>
  );
}

function SuperhostBadgeInline() {
  return (
    <View style={{ alignSelf: 'flex-start' }}>
      <View style={styles.superInline}>
        <StarIcon size={12} color={colors.terracotta} />
        <Text variant="small" color="#8A4A1F" style={{ fontFamily: font.semibold }}>
          Суперхозяин
        </Text>
      </View>
    </View>
  );
}

/** Карта района без точного адреса: круг вокруг смещённого центра */
function NeighbourhoodMap({ property }: { property: Property }) {
  const area = useMemo(() => {
    const c = approxLocation(property);
    const ring = circlePolygon(c, APPROX_RADIUS_M).geometry.coordinates[0];
    return { ...c, ring };
  }, [property]);
  return <MapWebView area={area} interactive={false} style={styles.miniMap} accessibilityLabel={`Карта района: ${property.city}. Жильё внутри отмеченного круга`} />;
}

const styles = StyleSheet.create({
  askBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSand,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.deepInk,
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  tour: {
    position: 'absolute',
    left: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 999,
    paddingHorizontal: 14,
    minHeight: HIT,
  },
  content: { padding: 20, marginTop: -20, backgroundColor: colors.bgCream, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 6 },
  facts: { flexDirection: 'row', gap: 6, marginTop: 18 },
  fact: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
    paddingVertical: 12,
    paddingHorizontal: 2,
    borderRadius: 16,
    backgroundColor: colors.surface,
    shadowColor: colors.deepInk,
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  factMedal: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center' },
  factValue: { fontFamily: font.bold, fontSize: 18, color: colors.deepInk, lineHeight: 22 },
  hostCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 18 },
  superInline: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.sandSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  divider: { marginVertical: 22 },
  amenities: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  amenity: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 8 },
  exp: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.borderSand, backgroundColor: colors.surface, minHeight: 64 },
  expOn: { borderColor: colors.oceanTeal, backgroundColor: colors.tealSoft },
  expIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.bgCream, alignItems: 'center', justifyContent: 'center' },
  expCheck: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: colors.textMuted, alignItems: 'center', justifyContent: 'center' },
  expCheckOn: { backgroundColor: colors.tealText, borderColor: colors.tealText },
  miniMap: { height: 170, borderRadius: radius.card, overflow: 'hidden' },
  mapLabel: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
});
