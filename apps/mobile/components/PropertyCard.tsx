import { formatDistance, formatPrice, getHost } from '@solnce/api-client';
import type { Property } from '@solnce/types';
import { BlurView } from 'expo-blur';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { PhotoArt } from '@/components/PhotoArt';
import { Text } from '@/components/Text';
import { CloseIcon, HeartIcon, PinIcon, StarIcon } from '@/components/icons';
import { IconButton, Rating } from '@/components/ui';
import { card, colors, font, shadow } from '@/constants/theme';
import { useApp } from '@/context/AppState';

export function FavoriteButton({ id, title, variant = 'filled' }: { id: string; title: string; variant?: 'filled' | 'plain' }) {
  const { isFavorite, toggleFavorite } = useApp();
  const fav = isFavorite(id);
  return (
    <IconButton
      label={fav ? `Убрать «${title}» из избранного` : `Добавить «${title}» в избранное`}
      variant={variant}
      onPress={() => toggleFavorite(id)}
      size={40}
    >
      <HeartIcon filled={fav} size={20} />
    </IconButton>
  );
}

export function SuperhostBadge() {
  return (
    <View style={styles.superhost}>
      <Text style={styles.superhostText}>Суперхозяин</Text>
    </View>
  );
}

/** Фото-пейджер с индикатором страниц */
export function PhotoPager({
  property,
  width,
  height,
  captionPosition = 'bottom-left',
  caption,
  dotsTop = false,
  onPress,
}: {
  property: Property;
  width: number;
  height: number;
  captionPosition?: 'bottom-left' | 'top-left' | 'top-right';
  caption?: false;
  dotsTop?: boolean;
  onPress?: () => void;
}) {
  const [page, setPage] = useState(0);
  return (
    <View style={{ width, height }}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        accessibilityLabel={`Фотографии: ${property.photos.length}`}
      >
        {property.photos.map((tone, i) => (
          <Pressable key={i} onPress={onPress} disabled={!onPress} accessible={false}>
            <PhotoArt uri={property.images?.[i]} tone={tone} variant={i + property.id.length} style={{ width, height }} captionPosition={captionPosition} caption={caption} />
          </Pressable>
        ))}
      </ScrollView>
      <View style={[styles.dots, dotsTop ? { top: 26, bottom: undefined } : null]} pointerEvents="none">
        {property.photos.map((_, i) => (
          <View key={i} style={[styles.dot, i === page ? styles.dotActive : null]} />
        ))}
      </View>
    </View>
  );
}

/** Стекло поверх фото: размытие + тёмная подложка, чтобы белый текст читался на любом снимке */
function Glass({ style, radius: r, children }: { style?: object; radius: number; children: ReactNode }) {
  return (
    <View style={[{ borderRadius: r, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' }, style]}>
      <BlurView intensity={28} tint="dark" experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,47,53,0.32)' }]} />
      {children}
    </View>
  );
}

function shortDistance(m: number): string {
  if (m === 0) return 'у воды';
  return m < 1000 ? `${m} м` : `${(m / 1000).toFixed(1).replace('.', ',')} км`;
}

/** Карточка объекта: фото на всю карточку и стеклянная инфо-панель поверх */
export function PropertyCard({ property, width }: { property: Property; width: number }) {
  const router = useRouter();
  const host = getHost(property.hostId);
  const { isFavorite, toggleFavorite } = useApp();
  const fav = isFavorite(property.id);
  const photoH = Math.round(width * 0.82);
  const open = () => router.push({ pathname: '/property/[id]', params: { id: property.id } });

  return (
    <View style={[styles.glassCard, { width, height: photoH }]}>
      <PhotoPager property={property} width={width} height={photoH} caption={false} dotsTop onPress={open} />

      {host?.superhost ? (
        <Glass radius={999} style={styles.chip}>
          <View style={styles.chipInner}>
            <BadgeIcon />
            <Text style={styles.chipText}>Суперхозяин</Text>
          </View>
        </Glass>
      ) : null}

      <Pressable
        onPress={() => toggleFavorite(property.id)}
        accessibilityRole="button"
        accessibilityState={{ selected: fav }}
        accessibilityLabel={fav ? `Убрать «${property.title}» из избранного` : `Добавить «${property.title}» в избранное`}
        hitSlop={4}
        style={styles.heartWrap}
      >
        <Glass radius={22} style={styles.heart}>
          <View style={styles.heartInner}>
            <HeartIcon filled={fav} size={21} color="#FFFFFF" />
          </View>
        </Glass>
      </Pressable>

      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${property.title}. ${formatDistance(property.beachDistanceM)}, рейтинг ${property.rating}. ${formatPrice(property.pricePerNight)} за сутки`}
        style={styles.panelWrap}
      >
        <Glass radius={18}>
          <View style={styles.panel}>
            <Text style={styles.title} numberOfLines={1}>
              {property.title}
            </Text>
            <View style={styles.metaRow}>
              <View style={styles.meta}>
                <PinIcon size={14} color="#FFFFFF" />
                <Text style={styles.metaText} numberOfLines={1}>
                  {shortDistance(property.beachDistanceM)} · {property.rating.toFixed(2).replace('.', ',')}
                </Text>
                <StarIcon size={13} color="#F4BE4B" />
              </View>
              <View style={styles.price}>
                <Text style={styles.priceText}>
                  {formatPrice(property.pricePerNight)}
                  <Text style={styles.priceUnit}> / сутки</Text>
                </Text>
              </View>
            </View>
          </View>
        </Glass>
      </Pressable>
    </View>
  );
}

function BadgeIcon() {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={9} r={5.5} />
      <Path d="M9.5 9l1.7 1.7L14.8 7.2M8.5 13.8L7 21l5-2.5 5 2.5-1.5-7.2" />
    </Svg>
  );
}

/** Мини-карточка для карты */
export function MiniPropertyCard({ property, onClose }: { property: Property; onClose: () => void }) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/property/[id]', params: { id: property.id } })}
      accessibilityRole="button"
      accessibilityLabel={`Открыть: ${property.title}`}
      style={[card, styles.mini]}
    >
      <PhotoArt uri={property.images?.[0]} tone={property.photos[0]} variant={property.id.length} caption={false} style={styles.miniPhoto} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant="title" numberOfLines={1} style={{ fontFamily: font.display, fontSize: 16 }}>
          {property.title}
        </Text>
        <Rating value={property.rating} count={property.reviewsCount} size={13} />
        <Text variant="caption" numberOfLines={1}>
          {property.city} · {formatDistance(property.beachDistanceM)}
        </Text>
        <Text variant="label">
          {formatPrice(property.pricePerNight)} <Text variant="caption">/ сутки</Text>
        </Text>
      </View>
      <View style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <IconButton label="Закрыть карточку" onPress={onClose} size={36}>
          <CloseIcon size={18} color={colors.textMuted} />
        </IconButton>
        <FavoriteButton id={property.id} title={property.title} variant="plain" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  glassCard: { borderRadius: 24, overflow: 'hidden', backgroundColor: colors.sandSoft, ...shadow.softNative },
  chip: { position: 'absolute', top: 12, left: 12 },
  chipInner: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { fontFamily: font.semibold, fontSize: 13, color: '#FFFFFF' },
  heartWrap: { position: 'absolute', top: 10, right: 10 },
  heart: { width: 44, height: 44 },
  heartInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  panelWrap: { position: 'absolute', left: 12, right: 12, bottom: 12 },
  panel: { paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  title: { fontFamily: font.displayBold, fontSize: 18, color: '#FFFFFF', textShadowColor: 'rgba(10,47,53,0.35)', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  metaText: { fontFamily: font.medium, fontSize: 13, color: '#FFFFFF', flexShrink: 1 },
  price: {
    backgroundColor: colors.sunsetCoral,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    shadowColor: '#F2573A',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  priceText: { fontFamily: font.bold, fontSize: 15, color: '#FFFFFF' },
  priceUnit: { fontFamily: font.medium, fontSize: 12, color: 'rgba(255,255,255,0.92)' },
  body: { padding: 16, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center' },
  tags: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 2 },
  superhost: { backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  superhostText: { fontFamily: font.semibold, fontSize: 12, color: colors.deepInk },
  dots: { position: 'absolute', bottom: 14, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.6)' },
  dotActive: { backgroundColor: '#FFFFFF', width: 16 },
  mini: { flexDirection: 'row', padding: 10, gap: 12, alignItems: 'center' },
  miniPhoto: { width: 92, height: 92, borderRadius: 14 },
});
