'use client';

/**
 * Работа с базой Supabase (боевая версия). Включается, когда заданы
 * NEXT_PUBLIC_SUPABASE_URL и NEXT_PUBLIC_SUPABASE_ANON_KEY; без них сайт — демо в браузере.
 * Права проверяет сама база (RLS, supabase/migrations) — здесь только запросы и перевод полей.
 */
import type { Booking, BookingStatus, HostListing } from '@solnce/types';
import { getSupabaseBrowser } from './supabase/client';
import { SUPABASE_URL } from './supabase/config';
import { newDraft, normalize } from './listings';
import { baseProperties, getLocalListing, settlements } from '@solnce/api-client';

export const sb = () => getSupabaseBrowser();
export const dbOn = () => !!getSupabaseBrowser();

type Row = Record<string, unknown>;
const arr = <T,>(v: unknown, d: T[] = []): T[] => (Array.isArray(v) ? (v as T[]) : d);
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);

/* ---------- Объявления ---------- */

/**
 * ВРЕМЕННО для тестов: примеры из витрины можно бронировать.
 * Такая бронь — тестовая: хранится только в этом браузере, хозяину не уходит. Выключить — false.
 */
export const TEST_SHOWCASE_BOOKING = false;

/** Тестовая бронь примера (см. TEST_SHOWCASE_BOOKING) */
export const isTestBooking = (b: { id: string }) => b.id.startsWith('test-');

/**
 * Примеры, заведённые в базе (бывшие тестовые объявления с номерами, хозяин — администрация).
 * Показываются в поиске со значком «Пример объявления», бронировать и писать хозяину нельзя.
 * Новый пример — добавить сюда id; превратить в обычное объявление — убрать.
 */
export const DB_EXAMPLE_IDS = new Set([
  'l-0aa7567f772c42c2b2b4b8d616db4bd3', // Бутик-отель у Филармонии в Бишкеке
  'l-166c4152d83c46859c261529971bbee8', // Гостевой дом с яблоневым садом в Чолпон-Ате
  'l-47fc41358abd4caa84d2408bbe8dee7b', // Хостел у Ошского базара
  'l-6210f872f8f94f0b9e77bcad429fef56', // Хостел для путешественников в Караколе
  'l-0025e2a2c1814b1584333c333f81dd2c', // Гостевой дом у самого берега в Тамчы
  'l-c707f8c04e804e70887b505b6671fcab', // Пансионат на первой линии в Чолпон-Ате
  'l-29a32b59c3df42e783f475bebcde666b', // Пансионат у парка в Бостери
  'l-79ea9c32d8e94f2a86250fc21b66cfad', // База отдыха в горах Чон-Кемина
  'l-e100181dbba44cdd81295b4b4102f020', // Зона отдыха с беседками в Бостери
  'l-8e7b3e328e664a4c877612d3d859068b', // Гостиница в центре Каракола
  'l-680a41593827411cb12e0c8dc7cbab7a', // Апарт-отель в Бишкеке
  'l-caca58da46b94fccbcd87e7e0b85adff', // Апарт-отель у набережной в Чолпон-Ате
]);

/** Пример из витрины: в боевой версии его можно смотреть, но не бронировать и не писать хозяину */
export function isShowcase(id: string): boolean {
  if (!dbOn()) return false;
  if (DB_EXAMPLE_IDS.has(id)) return true;
  return !getLocalListing(id) && baseProperties().some((p) => p.id === id);
}

/**
 * Сколько настоящих объявлений в городе нужно, чтобы примеры там больше не показывались гостям.
 * Примеры не удаляются — только скрываются из поиска; вернуть все — поставить Infinity.
 */
export const EXAMPLES_HIDE_AT = 5;

const cityKey = (city: string) => city.trim().toLowerCase();

/** Поиск для гостей: в городах, где уже есть EXAMPLES_HIDE_AT настоящих объявлений, примеров нет */
export function forGuests<T extends { id: string; city: string }>(list: T[]): T[] {
  const real = new Map<string, number>();
  for (const p of list) if (!isShowcase(p.id)) real.set(cityKey(p.city), (real.get(cityKey(p.city)) ?? 0) + 1);
  return list.filter((p) => !isShowcase(p.id) || (real.get(cityKey(p.city)) ?? 0) < EXAMPLES_HIDE_AT);
}

/** Строка таблицы listings (или витрины listings_public) → объявление */
/**
 * Где показать объявление. Точка хозяина — как есть; без неё — центр посёлка из нашего справочника
 * (а не то, что когда-то записалось в базу: так исправленный справочник сразу чинит все такие объявления).
 */
function placeOf(r: Row, fallback: { lat: number; lng: number }) {
  const saved = { lat: num(r.lat, fallback.lat), lng: num(r.lng, fallback.lng) };
  if (r.pinned === true) return saved;
  const name = str(r.settlement).trim().toLowerCase();
  const s = settlements.find((x) => x.name.toLowerCase() === name);
  return s ? { lat: s.lat, lng: s.lng } : saved;
}

export function rowToListing(r: Row): HostListing {
  const base = newDraft(str(r.owner_id), str(r.host_name));
  const l: HostListing = {
    ...base,
    id: str(r.id),
    status: (str(r.status) || 'published') as HostListing['status'],
    moderation: (r.moderation as HostListing['moderation']) ?? undefined,
    ownerId: str(r.owner_id),
    hostName: str(r.host_name),
    hostLanguages: arr<string>(r.host_languages, ['ru']),
    rating: num(r.rating),
    reviewsCount: num(r.reviews_count),
    hostRating: num(r.host_rating),
    hostReviewsCount: num(r.host_reviews_count),
    hostId: `u-${str(r.owner_id) || str(r.id)}`,
    type: (str(r.type) || 'house') as HostListing['type'],
    scene: (r.scene as HostListing['scene']) ?? null,
    settlement: str(r.settlement),
    region: (r.region as string) ?? undefined,
    resort: (r.resort as string) ?? undefined,
    area: (r.area as HostListing['area']) ?? undefined,
    location: placeOf(r, base.location),
    beachDistanceM: num(r.beach_distance_m, 500),
    sceneLabel: (r.scene_label as string) || undefined,
    landmark: (r.landmark as string) || undefined,
    landmarkM: typeof r.landmark_m === 'number' ? r.landmark_m : undefined,
    address: str(r.address),
    pinned: r.pinned === true,
    directions: str(r.directions) || undefined,
    images: arr<string>(r.images),
    title: str(r.title),
    description: str(r.description),
    guestsMax: num(r.guests_max, 2),
    bedrooms: num(r.bedrooms, 1),
    beds: num(r.beds, 1),
    baths: num(r.baths, 1),
    areaM2: num(r.area_m2),
    amenities: arr(r.amenities),
    experiences: arr(r.experiences),
    experiencePrices: (r.experience_prices as HostListing['experiencePrices']) ?? {},
    customAmenities: arr(r.custom_amenities),
    customExperiences: arr(r.custom_experiences),
    rules: arr(r.rules),
    customRules: arr(r.custom_rules),
    customFees: arr(r.custom_fees),
    pricePerNight: num(r.price_per_night),
    cleaningFee: num(r.cleaning_fee),
    weekendPrice: typeof r.weekend_price === 'number' ? r.weekend_price : undefined,
    seasonalPrices: arr(r.seasonal_prices),
    rooms: arr(r.rooms),
    facilities: Array.isArray(r.facilities) ? (r.facilities as HostListing['facilities']) : undefined,
    minNights: num(r.min_nights, 1),
    freeCancellation: r.free_cancellation !== false,
    blockedDates: arr<string>(r.blocked_dates),
    createdAt: str(r.created_at, base.createdAt),
    updatedAt: str(r.updated_at, base.updatedAt),
  };
  return normalize(l);
}

/** Объявление → строка для сохранения (только свои поля таблицы) */
export function listingToRow(l: HostListing): Row {
  return {
    id: l.id,
    owner_id: l.ownerId,
    status: l.status,
    host_name: (l.hostName || '').slice(0, 80),
    host_languages: (l.hostLanguages?.length ? l.hostLanguages : ['ru']).slice(0, 20),
    type: l.type,
    scene: l.scene,
    settlement: l.settlement,
    region: l.region ?? null,
    resort: l.resort?.trim() || null,
    area: l.area ?? null,
    lat: l.location?.lat ?? null,
    lng: l.location?.lng ?? null,
    beach_distance_m: l.beachDistanceM,
    // у озера ориентир не нужен — расстояние до воды
    scene_label: l.scene === 'other' ? l.sceneLabel?.trim().slice(0, 40) || null : null,
    landmark: l.scene && l.scene !== 'beach' ? l.landmark?.trim().slice(0, 40) || null : null,
    landmark_m: l.scene && l.scene !== 'beach' && l.landmark?.trim() && l.landmarkM != null ? l.landmarkM : null,
    address: l.address,
    pinned: !!l.pinned,
    directions: l.directions?.trim().slice(0, 500) || null,
    images: l.images ?? [],
    title: l.title,
    description: l.description,
    guests_max: l.guestsMax,
    bedrooms: l.bedrooms,
    beds: l.beds,
    baths: l.baths,
    area_m2: l.areaM2,
    amenities: l.amenities,
    experiences: l.experiences,
    experience_prices: l.experiencePrices ?? {},
    custom_amenities: l.customAmenities ?? [],
    custom_experiences: l.customExperiences ?? [],
    rules: l.rules ?? [],
    custom_rules: l.customRules ?? [],
    custom_fees: l.customFees ?? [],
    price_per_night: l.pricePerNight,
    cleaning_fee: l.cleaningFee,
    weekend_price: l.weekendPrice || null,
    seasonal_prices: l.seasonalPrices ?? [],
    rooms: l.rooms ?? [],
    // Нет поля (до миграции 048 и хозяин не трогал) — не пишем
    ...(l.facilities ? { facilities: l.facilities } : {}),
    min_nights: l.minNights ?? 1,
    free_cancellation: l.freeCancellation,
    blocked_dates: l.blockedDates,
    moderation: l.moderation ?? null,
  };
}

/** Видимые объявления: витрина для всех + свои (хозяин) или все (администратор) */
export async function fetchListings(uid: string | null, role: string | undefined): Promise<HostListing[]> {
  const c = sb();
  if (!c) return [];
  const [pub, own] = await Promise.all([
    c.from('listings_public').select('*'),
    uid && (role === 'host' || role === 'admin') ? (role === 'admin' ? c.from('listings').select('*') : c.from('listings').select('*').eq('owner_id', uid)) : Promise.resolve({ data: [] as Row[], error: null }),
  ]);
  if (pub.error) console.warn('[db] listings_public:', pub.error.message);
  if (own.error) console.warn('[db] listings:', own.error.message);
  const map = new Map<string, HostListing>();
  for (const r of (pub.data ?? []) as Row[]) map.set(str(r.id), rowToListing({ ...r, status: 'published' }));
  // полные строки (свои/все для админа) важнее витрины: в них статус, адрес, модерация
  // рейтинг есть только в витрине — переносим его в полную строку
  for (const r of (own.data ?? []) as Row[]) {
    const pub = map.get(str(r.id));
    const l = rowToListing(r);
    map.set(str(r.id), pub ? { ...l, rating: pub.rating, reviewsCount: pub.reviewsCount, hostRating: pub.hostRating, hostReviewsCount: pub.hostReviewsCount } : l);
  }
  return [...map.values()].filter((l) => l.status !== 'deleted' || l.ownerId === uid);
}

export async function saveListingDb(l: HostListing): Promise<string | null> {
  const c = sb();
  if (!c) return null;
  let { error } = await c.from('listings').upsert(listingToRow(l));
  // база ещё без миграции 030 — сохраняем без точки и «Как добраться», чтобы объявление не потерялось
  if (error && /pinned|directions/.test(error.message)) {
    const { pinned: _p, directions: _d, ...rest } = listingToRow(l);
    ({ error } = await c.from('listings').upsert(rest));
  }
  if (error) {
    console.warn('[db] сохранение объявления:', error.message);
    return error.message;
  }
  return null;
}

/** Удалить объявление: его фото из хранилища и саму запись (только своё — проверяет база) */
export async function deleteListingDb(l: HostListing): Promise<string | null> {
  const c = sb();
  if (!c) return null;
  // обложки, сохранённые в бронях гостей, остаются: по ним гость узнаёт поездку в истории (миграция 051)
  const kept = new Set(
    ((await c.from('bookings').select('listing_photo').eq('listing_id', l.id)).data ?? []).map((r) => str((r as Row).listing_photo)),
  );
  // фото объекта и свои фото категорий номеров
  for (const img of new Set([...(l.images ?? []), ...(l.rooms ?? []).flatMap((r) => r.images)])) {
    if (img.startsWith('http') && !kept.has(img)) await removeImage(img).catch(() => undefined);
  }
  const { error } = await c.from('listings').delete().eq('id', l.id);
  if (error) {
    console.warn('[db] удаление объявления:', error.message);
    return error.message;
  }
  return null;
}

/* ---------- Фото (Storage) ---------- */

const PHOTO_BUCKET = 'listing-photos';
const publicPrefix = (bucket: string) => `${SUPABASE_URL}/storage/v1/object/public/${bucket}/`;

/** Загрузить фото в папку пользователя, вернуть публичный адрес */
export async function uploadImage(blob: Blob, bucket: 'listing-photos' | 'ads' = PHOTO_BUCKET): Promise<string> {
  const c = sb();
  if (!c) throw new Error('База не подключена');
  const { data: u } = await c.auth.getUser();
  if (!u.user) throw new Error('Нужно войти');
  const path = `${bucket === 'ads' ? 'ads' : u.user.id}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await c.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error(error.message);
  return publicPrefix(bucket) + path;
}

export async function removeImage(url: string): Promise<void> {
  const c = sb();
  if (!c) return;
  for (const bucket of [PHOTO_BUCKET, 'ads']) {
    const p = publicPrefix(bucket);
    if (url.startsWith(p)) {
      await c.storage.from(bucket).remove([url.slice(p.length)]);
      return;
    }
  }
}

/* ---------- Брони ---------- */

function rowToBooking(r: Row): Booking {
  return {
    id: str(r.id),
    // объявление удалено — listing_id пуст, но id остаётся в снимке (миграция 051): по нему находится переписка
    propertyId: str(r.listing_id) || str(r.listing_ref),
    checkIn: str(r.check_in),
    checkOut: str(r.check_out),
    guests: (r.guests as Booking['guests']) ?? { adults: 1, children: 0, pets: 0 },
    total: num(r.total),
    status: (str(r.status) || 'pending') as BookingStatus,
    guestName: str(r.guest_name),
    message: (r.message as string) ?? undefined,
    flexDays: (r.flex_days as number) ?? undefined,
    guestId: str(r.guest_id),
    hostId: str(r.host_id) || undefined,
    createdAt: str(r.created_at),
    cancelRequestedAt: (r.cancel_requested_at as string) || undefined,
    cancelReason: (r.cancel_reason as string) || undefined,
    cancelledBy: (r.cancelled_by as Booking['cancelledBy']) || undefined,
    roomId: (r.room_id as string) || undefined,
    units: typeof r.units === 'number' ? r.units : undefined,
    listingTitle: (r.listing_title as string) || undefined,
    listingCity: (r.listing_city as string) || undefined,
    listingPhoto: (r.listing_photo as string) || undefined,
    listingDeleted: !r.listing_id,
  };
}

export async function fetchBookings(): Promise<Booking[]> {
  const c = sb();
  if (!c) return [];
  const { data, error } = await c.from('bookings').select('*').order('created_at', { ascending: false });
  if (error) console.warn('[db] bookings:', error.message);
  return ((data ?? []) as Row[]).map(rowToBooking);
}

export async function insertBooking(b: Booking): Promise<{ booking?: Booking; error?: string }> {
  const c = sb();
  if (!c) return { error: 'База не подключена' };
  const { data, error } = await c
    .from('bookings')
    .insert({
      listing_id: b.propertyId,
      guest_name: (b.guestName ?? '').slice(0, 80),
      check_in: b.checkIn,
      check_out: b.checkOut,
      guests: b.guests,
      total: Math.round(b.total),
      message: b.message ?? null,
      flex_days: b.flexDays ?? null,
      ...(b.offerId ? { offer_id: b.offerId } : {}),
      ...(b.roomId ? { room_id: b.roomId, units: Math.max(1, b.units ?? 1) } : {}),
    })
    .select('*')
    .single();
  if (error) return { error: error.message };
  return { booking: rowToBooking(data as Row) };
}

export async function updateBookingDb(id: string, status: BookingStatus): Promise<string | null> {
  const c = sb();
  if (!c) return null;
  const { error } = await c.from('bookings').update({ status }).eq('id', id);
  return error?.message ?? null;
}

/** Отмена брони (миграция 035): что разрешено гостю и хозяину, проверяет база */
export async function patchBookingCancelDb(
  id: string,
  patch: { status?: BookingStatus; cancel_requested_at?: string | null; cancel_reason?: string | null },
): Promise<string | null> {
  const c = sb();
  if (!c) return null;
  // .select: если права не пустили, база не ругается, а просто ничего не меняет — ловим это
  const { data, error } = await c.from('bookings').update(patch).eq('id', id).select('id');
  if (error) return error.message;
  return data && data.length ? null : 'schema cache: нет прав на изменение брони';
}

/* ---------- Избранное ---------- */

export async function fetchFavorites(): Promise<string[]> {
  const c = sb();
  if (!c) return [];
  const { data } = await c.from('favorites').select('listing_id');
  return ((data ?? []) as Row[]).map((r) => str(r.listing_id));
}

export async function setFavoriteDb(listingId: string, on: boolean): Promise<void> {
  const c = sb();
  if (!c) return;
  if (on) await c.from('favorites').upsert({ listing_id: listingId });
  else await c.from('favorites').delete().eq('listing_id', listingId);
}

/* ---------- Просмотры ---------- */

export async function addViewDb(listingId: string): Promise<void> {
  const c = sb();
  if (!c) return;
  await c.from('listing_views').insert({ listing_id: listingId });
}

/** Просмотры своих объявлений (база отдаёт только свои) */
export async function fetchViews(): Promise<Record<string, string[]>> {
  const c = sb();
  if (!c) return {};
  const since = new Date(Date.now() - 730 * 864e5).toISOString();
  const { data } = await c.from('listing_views').select('listing_id, viewed_at').gte('viewed_at', since).limit(20000);
  const out: Record<string, string[]> = {};
  for (const r of (data ?? []) as Row[]) (out[str(r.listing_id)] ??= []).push(str(r.viewed_at));
  return out;
}

/* ---------- Имена ---------- */

export async function fetchNames(ids: string[]): Promise<Record<string, string>> {
  const c = sb();
  const uniq = [...new Set(ids.filter(Boolean))];
  if (!c || !uniq.length) return {};
  const { data } = await c.from('public_profiles').select('id, full_name').in('id', uniq);
  return Object.fromEntries(((data ?? []) as Row[]).map((r) => [str(r.id), str(r.full_name)]));
}
