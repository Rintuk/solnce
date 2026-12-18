/**
 * API-клиент «Солнце и Море».
 * Сейчас работает на моковых данных; при подключении бэкенда (этап 3)
 * реализация функций заменится запросами к API, сигнатуры останутся.
 */
import type { AmenityId, BedKind, CategoryId, Facility, FacilityId, RoomFeatureId, Guests, Host, HostListing, Property, PropertyType, RoomType, SearchFilters, Trip } from '@solnce/types';
import * as mock from './mock';
import { addDays, diffDays, fromISODate, plural, startOfToday, toISODate } from './format';

export * from './format';
export {
  amenities,
  bookingRequests,
  categories,
  collectionPhotos,
  conversations,
  currentUser,
  experiences,
  hostPerformance,
  houseRules,
  hostPropertyIds,
  hostStatsByPeriod,
  hosts,
  propertyTypes,
  quickTemplates,
  regions,
  settlements,
  testPhoto,
} from './mock';

/* ---------- Объявления хозяев, созданные в приложении ----------
 * Пока нет бэкенда, веб-приложение передаёт их сюда из браузера (setLocalListings).
 * Объявление с id объекта-примера заменяет его (хозяин отредактировал свой объект). */
let localListings: HostListing[] = [];

export function setLocalListings(list: HostListing[]) {
  localListings = list;
}

export function getLocalListing(id: string): HostListing | undefined {
  return localListings.find((l) => l.id === id);
}

/** Объекты для поиска: только опубликованные */
export function getProperties(): Property[] {
  const overridden = new Map(localListings.map((l) => [l.id, l]));
  const base = mock.properties.flatMap((p) => {
    const o = overridden.get(p.id);
    if (!o) return [p];
    return o.status === 'published' ? [o] : [];
  });
  const fresh = localListings.filter((l) => l.status === 'published' && !mock.properties.some((p) => p.id === l.id));
  return [...base, ...fresh];
}

/** Объект по id — в любом статусе (страница сама решит, показывать ли черновик) */
/** Все объекты-примеры, включая скрытые (для администратора) */
export function baseProperties(): Property[] {
  return mock.properties;
}

export function getProperty(id: string): Property | undefined {
  return getLocalListing(id) ?? mock.properties.find((p) => p.id === id);
}

/** Языки хозяина: первыми основные (кыргызский, русский, английский), потом остальные */
export const HOST_LANGUAGES: { id: string; label: string; main?: boolean }[] = [
  { id: 'ky', label: 'кыргызский', main: true },
  { id: 'ru', label: 'русский', main: true },
  { id: 'en', label: 'английский', main: true },
  { id: 'kk', label: 'казахский' },
  { id: 'uz', label: 'узбекский' },
  { id: 'tg', label: 'таджикский' },
  { id: 'tr', label: 'турецкий' },
  { id: 'zh', label: 'китайский' },
  { id: 'ko', label: 'корейский' },
  { id: 'de', label: 'немецкий' },
  { id: 'fr', label: 'французский' },
  { id: 'es', label: 'испанский' },
  { id: 'it', label: 'итальянский' },
  { id: 'ar', label: 'арабский' },
  { id: 'fa', label: 'персидский' },
  { id: 'hi', label: 'хинди' },
  { id: 'ja', label: 'японский' },
];

/** Коды языков → названия в порядке списка */
export function languageLabels(codes: string[] | undefined): string[] {
  const set = new Set(codes?.length ? codes : ['ru']);
  return HOST_LANGUAGES.filter((x) => set.has(x.id)).map((x) => x.label);
}

export function getHost(id: string): Host | undefined {
  const known = mock.hosts.find((h) => h.id === id);
  if (known) return known;
  const l = localListings.find((x) => x.hostId === id);
  if (!l) return undefined;
  const name = l.hostName || 'Хозяин';
  const initials = name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || 'Х';
  return { id, name, initials, superhost: false, responseTime: l.hostReviewsCount ? 'хозяин на сервисе' : 'новый хозяин', languages: languageLabels(l.hostLanguages), rating: l.hostRating ?? 0, reviewsCount: l.hostReviewsCount ?? 0 };
}

export function getReviews(propertyId: string) {
  return mock.reviews.filter((r) => r.propertyId === propertyId);
}

export function getAmenity(id: string) {
  return mock.amenities.find((a) => a.id === id);
}

export function getExperience(id: string) {
  return mock.experiences.find((e) => e.id === id);
}

/** Цена занятия у этого объекта: своё занятие хозяина → его цена из каталога → цена каталога */
export function experiencePrice(p: Property, id: string): number {
  const custom = p.customExperiences?.find((c) => c.id === id);
  if (custom) return custom.price;
  const own = p.experiencePrices?.[id as keyof NonNullable<Property['experiencePrices']>];
  return own ?? getExperience(id)?.price ?? 0;
}

/** Название занятия (из каталога или своё хозяина) */
export function experienceTitle(p: Property, id: string): string {
  return p.customExperiences?.find((c) => c.id === id)?.title ?? getExperience(id)?.title ?? '';
}

/** Все занятия объекта для гостя: из каталога и свои хозяина (icon — выбранная поза Капи) */
export function propertyExperiences(p: Property): { id: string; title: string; duration: string; price: number; icon?: string }[] {
  const fromCatalog = mock.experiences
    .filter((e) => p.experiences.includes(e.id))
    .map((e) => ({ id: e.id, title: e.title, duration: e.duration, price: experiencePrice(p, e.id) }));
  const own = (p.customExperiences ?? []).map((c) => ({ id: c.id, title: c.title, duration: c.duration, price: c.price, icon: c.icon }));
  return [...fromCatalog, ...own];
}

/** Префикс id нового диалога по объявлению, где переписки ещё не было */
const NEW_CHAT_PREFIX = 'p-';

/** Диалог по id; для `p-<propertyId>` — новый пустой диалог с хозяином этого объявления */
export function getConversation(id: string) {
  const existing = mock.conversations.find((c) => c.id === id);
  if (existing) return existing;
  if (!id.startsWith(NEW_CHAT_PREFIX)) return undefined;
  const p = getProperty(id.slice(NEW_CHAT_PREFIX.length));
  const host = p && getHost(p.hostId);
  if (!p || !host) return undefined;
  return { id, propertyId: p.id, withName: host.name, withInitials: host.initials, bookingLabel: p.title, unread: 0, messages: [] };
}

/** id диалога с хозяином объявления: существующий или новый */
export function conversationIdForProperty(propertyId: string): string {
  return mock.conversations.find((c) => c.propertyId === propertyId)?.id ?? `${NEW_CHAT_PREFIX}${propertyId}`;
}

/** Удобство есть у жилья. Барбекю-зона — ещё и у тех, кто отметил «Мангал» в занятиях рядом */
export function hasAmenity(p: Property, a: AmenityId): boolean {
  return p.amenities.includes(a) || (a === 'bbq_area' && p.experiences.includes('bbq'));
}

/** Горящее: можно заехать в ближайшие 7 дней — есть свободное окно от минимума ночей (не меньше 2) */
export function freeSoon(p: Property, days = 7): boolean {
  const blocked = getBlockedDates(p.id);
  const need = Math.max(2, p.minNights ?? 1);
  const today = startOfToday();
  let run = 0;
  for (let i = 0; i < days - 1 + need; i++) {
    run = blocked.has(toISODate(addDays(today, i))) ? 0 : run + 1;
    if (run >= need) return true;
  }
  return false;
}

/** «Отели» — гостиницы, апарт-отели, пансионаты, гостевые дома, хостелы */
const HOTEL_TYPES: string[] = ['hotel', 'aparthotel', 'pension', 'guesthouse', 'hostel'];
/** Жильё целиком: в пансионате оно остаётся в своей подборке, а не в «Отелях» */
const HOME_TYPES: string[] = ['apartment', 'house', 'townhouse'];

/** Кружки под поиском: Коттеджи, Квартиры, Отели — по типу жилья; остальные — по признакам объявления */
export function matchesCategory(p: Property, c: CategoryId): boolean {
  switch (c) {
    case 'hot':
      return freeSoon(p);
    case 'villa':
      return p.type === 'house' || p.type === 'townhouse';
    case 'bungalow':
      return p.type === 'apartment';
    case 'overwater':
      return HOTEL_TYPES.includes(p.type) || (p.area === 'resort' && !HOME_TYPES.includes(p.type));
    default:
      return p.categories.includes(c);
  }
}

export function filterProperties(list: Property[], f: SearchFilters): Property[] {
  const q = f.query?.trim().toLowerCase();
  return list.filter((p) => {
    if (q && !`${p.title} ${p.city} ${p.country} ${p.resort ?? ''} ${p.area === 'private' ? 'частный сектор' : p.area === 'resort' ? 'пансионат' : ''}`.toLowerCase().includes(q)) return false;
    if (f.category && !matchesCategory(p, f.category)) return false;
    if (f.priceMin != null && p.pricePerNight < f.priceMin) return false;
    if (f.priceMax != null && p.pricePerNight > f.priceMax) return false;
    if (f.types?.length && !f.types.includes(p.type)) return false;
    if (f.amenities?.length && !f.amenities.every((a) => hasAmenity(p, a))) return false;
    if (f.freeCancellation && !p.freeCancellation) return false;
    if (f.guests && p.guestsMax < f.guests) return false;
    if (f.checkIn && f.checkOut && f.checkOut > f.checkIn && !rangeIsFree(p.id, f.checkIn, f.checkOut)) return false;
    return true;
  });
}

/** Шкала цены в фильтре: 100 – 100 000 сом. На краях — без ограничения («100 000 и дороже») */
// step — для ровного ползунка мобильного приложения; на сайте шкала логарифмическая (priceAt)
export const PRICE_BOUNDS = { min: 100, max: 100000, step: 500 };

/**
 * Позиция ползунка 0..1 ↔ цена. Шкала логарифмическая: обычные цены (1–15 тыс.) занимают
 * середину ползунка, а не сжаты в его начало. Цена округляется до «круглых» шагов.
 */
export function priceAt(t: number): number {
  const { min, max } = PRICE_BOUNDS;
  if (t <= 0) return min;
  if (t >= 1) return max;
  const raw = min * Math.pow(max / min, t);
  const step = raw < 1000 ? 50 : raw < 5000 ? 100 : raw < 20000 ? 500 : 1000;
  return Math.min(max, Math.max(min, Math.round(raw / step) * step));
}

export function priceToT(price: number): number {
  const { min, max } = PRICE_BOUNDS;
  if (price <= min) return 0;
  if (price >= max) return 1;
  return Math.log(price / min) / Math.log(max / min);
}

/** Гистограмма цен для слайдера фильтра (корзины — по той же шкале, что и ползунок) */
export function priceHistogram(list: Property[], bins = 20): number[] {
  const counts = Array(bins).fill(0);
  for (const p of list) {
    const i = Math.min(bins - 1, Math.floor(priceToT(p.pricePerNight) * bins));
    counts[i] += 1;
  }
  return counts;
}

/* ---------- Календарь и цены ---------- */

function seedOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

/** Занятые даты на ближайшие 90 дней (детерминированно по объекту) */
/* Занятые ночи из базы: закрытые хозяином + подтверждённые брони (миграция 034). Веб-приложение кладёт их сюда. */
const busyById = new Map<string, string[]>();
export function setBusyDates(propertyId: string, dates: string[]) {
  busyById.set(propertyId, dates);
}

export function getBlockedDates(propertyId: string): Set<string> {
  const busy = busyById.get(propertyId) ?? [];
  const local = getLocalListing(propertyId);
  if (local) return new Set([...local.blockedDates, ...busy]);
  // выдуманные занятые дни — только у демо-объектов; у настоящих объявлений их нет
  if (!mock.properties.some((p) => p.id === propertyId)) return new Set(busy);
  const today = startOfToday();
  const seed = seedOf(propertyId);
  const blocked = new Set<string>();
  for (let block = 0; block < 6; block++) {
    const start = ((seed >> (block * 3)) % 9) + block * 14 + 8;
    const len = 2 + ((seed >> block) % 3);
    for (let i = 0; i < len; i++) blocked.add(toISODate(addDays(today, start + i)));
  }
  return blocked;
}

/**
 * Тариф дня. Никаких автоматических наценок: всё задаёт хозяин.
 * high — особая цена хозяина на период; weekend — его цена на пятницу и субботу; иначе обычная.
 */
export type DayTariff = 'regular' | 'weekend' | 'high';

function seasonFor(p: Property, date: string) {
  return p.seasonalPrices?.find((s) => s.from <= date && date <= s.to && s.price > 0);
}

export function tariffFor(date: string, p?: Property): DayTariff {
  if (!p) return 'regular';
  if (seasonFor(p, date)) return 'high';
  const wd = fromISODate(date).getDay();
  return p.weekendPrice && (wd === 5 || wd === 6) ? 'weekend' : 'regular';
}

/** Цена ночи, начинающейся в этот день: особый период → выходные → обычная */
export function priceForDate(p: Property, date: string): number {
  const s = seasonFor(p, date);
  if (s) return s.price;
  const wd = fromISODate(date).getDay();
  if (p.weekendPrice && (wd === 5 || wd === 6)) return p.weekendPrice;
  return p.pricePerNight;
}

/** Название особого периода хозяина для подсказки */
export function seasonLabel(p: Property, date: string): string | undefined {
  return seasonFor(p, date)?.label;
}

/**
 * Ориентировочная стоимость проживания в сомах. Бесплатная версия:
 * без сервисного сбора и онлайн-оплаты — гость платит напрямую хозяину.
 */
export interface PriceQuote {
  nights: number;
  nightly: { date: string; price: number }[];
  accommodation: number;
  cleaning: number;
  experiences: number;
  total: number;
}

export function quote(
  p: Property,
  checkIn: string,
  checkOut: string,
  opts: { experienceIds?: string[]; guests?: Guests; nightlyPrice?: number; room?: RoomType; units?: number } = {},
): PriceQuote {
  const nights = Math.max(0, diffDays(checkIn, checkOut));
  const units = opts.room ? Math.max(1, opts.units ?? 1) : 1;
  const nightly = Array.from({ length: nights }, (_, i) => {
    const date = toISODate(addDays(fromISODate(checkIn), i));
    // персональная цена хозяина (предложение) — одна на все ночи; у категории номеров — её цена × число номеров
    const one = opts.nightlyPrice ?? (opts.room ? roomPriceForDate(opts.room, date) : priceForDate(p, date));
    return { date, price: one * units };
  });
  const accommodation = nightly.reduce((s, n) => s + n.price, 0);
  const cleaning = nights ? p.cleaningFee : 0;
  // Занятия рядом — только прайс, оплачиваются на месте: в сумму брони не входят
  return { nights, nightly, accommodation, cleaning, experiences: 0, total: accommodation + cleaning };
}

/* ---------- Номера: пансионаты, гостевые дома, хостелы ---------- */

/** Типы жилья, у которых могут быть категории номеров */
export const ROOM_PROPERTY_TYPES: PropertyType[] = ['pension', 'guesthouse', 'hostel', 'hotel', 'aparthotel', 'recreation'];
export const canHaveRooms = (t: PropertyType) => ROOM_PROPERTY_TYPES.includes(t);
/** Объявление продаётся по номерам */
export const hasRooms = (p: Pick<Property, 'rooms'>) => (p.rooms?.length ?? 0) > 0;

/** Сколько гостей вмещают все номера объекта */
export const roomsGuests = (p: Pick<Property, 'rooms'>) => (p.rooms ?? []).reduce((s, r) => s + (r.kind === 'bed' ? 1 : r.guests) * r.count, 0);
/** Сколько всего номеров (мест) у объекта */
export const roomsUnits = (p: Pick<Property, 'rooms'>) => (p.rooms ?? []).reduce((s, r) => s + r.count, 0);
/** Слово к числу номеров: «номеров», «мест», у смешанного хостела — «мест и номеров» */
export function roomsUnitsWord(p: Pick<Property, 'rooms'>): string {
  const rooms = p.rooms ?? [];
  const n = roomsUnits(p);
  if (rooms.length && rooms.every((r) => r.kind === 'bed')) return plural(n, ['место', 'места', 'мест']);
  if (rooms.some((r) => r.kind === 'bed')) return 'мест и номеров';
  return plural(n, ['номер', 'номера', 'номеров']);
}
/** «12 номеров · 3 категории» — вместо общей вместимости у пансионата, отеля, хостела */
export function roomsSummary(p: Pick<Property, 'rooms'>, withCategories = true): string {
  const k = (p.rooms ?? []).length;
  if (!k) return '';
  const units = `${roomsUnits(p)} ${roomsUnitsWord(p)}`;
  return withCategories ? `${units} · ${k} ${plural(k, ['категория', 'категории', 'категорий'])}` : units;
}

/** Цена суток категории: особый период → выходные → обычная */
export function roomPriceForDate(r: RoomType, date: string): number {
  const s = r.seasonalPrices?.find((x) => x.from <= date && date <= x.to && x.price > 0);
  if (s) return s.price;
  const wd = fromISODate(date).getDay();
  if (r.weekendPrice && (wd === 5 || wd === 6)) return r.weekendPrice;
  return r.price;
}

/** Самая низкая цена по категориям — для «от N сом» */
export function roomsMinPrice(p: Pick<Property, 'rooms'>): number {
  const prices = (p.rooms ?? []).map((r) => r.price).filter((x) => x > 0);
  return prices.length ? Math.min(...prices) : 0;
}

/* Сколько номеров категории занято подтверждёнными бронями по ночам (из базы, функция listing_room_busy) */
const roomBusyById = new Map<string, Record<string, Record<string, number>>>();
export function setRoomBusy(propertyId: string, busy: Record<string, Record<string, number>>) {
  roomBusyById.set(propertyId, busy);
}

/** Свободно номеров (мест) категории в ночь date: всего − подтверждённые брони − закрытые хозяином */
export function roomFreeOn(propertyId: string, r: RoomType, date: string): number {
  const booked = roomBusyById.get(propertyId)?.[r.id]?.[date] ?? 0;
  const closed = (r.closures ?? []).reduce((s, c) => (c.from <= date && date <= c.to ? s + c.units : s), 0);
  return Math.max(0, r.count - booked - closed);
}

/** Свободно номеров на весь срок — минимум по ночам */
export function roomFree(propertyId: string, r: RoomType, checkIn: string, checkOut: string): number {
  const n = diffDays(checkIn, checkOut);
  if (n <= 0) return r.count;
  let free = r.count;
  for (let i = 0; i < n; i++) free = Math.min(free, roomFreeOn(propertyId, r, toISODate(addDays(fromISODate(checkIn), i))));
  return free;
}

/* ---------- Номер: кровати, санузел, что есть в номере ---------- */

export const BED_KINDS: { id: BedKind; one: [string, string, string]; short: string }[] = [
  { id: 'double', one: ['двуспальная кровать', 'двуспальные кровати', 'двуспальных кроватей'], short: 'двуспальная' },
  { id: 'single', one: ['односпальная кровать', 'односпальные кровати', 'односпальных кроватей'], short: 'односпальная' },
  { id: 'bunk', one: ['двухъярусная кровать', 'двухъярусные кровати', 'двухъярусных кроватей'], short: 'двухъярусная' },
  { id: 'sofa', one: ['диван-кровать', 'диван-кровати', 'диван-кроватей'], short: 'диван-кровать' },
];

/** «1 двуспальная кровать · 1 диван-кровать»; без разбивки — «2 кровати» */
export function bedsLabel(r: Pick<RoomType, 'beds' | 'bedding'>): string {
  const parts = BED_KINDS.filter((b) => (r.bedding?.[b.id] ?? 0) > 0).map((b) => `${r.bedding![b.id]} ${plural(r.bedding![b.id]!, b.one)}`);
  if (parts.length) return parts.join(' · ');
  return r.beds > 0 ? `${r.beds} ${plural(r.beds, ['кровать', 'кровати', 'кроватей'])}` : '';
}
export const beddingTotal = (b?: Partial<Record<BedKind, number>>) => BED_KINDS.reduce((s, k) => s + (b?.[k.id] ?? 0), 0);

export type RoomFeatureGroup = 'bath' | 'view' | 'room' | 'hostel';
export const ROOM_FEATURE_GROUPS: { id: RoomFeatureGroup; title: string }[] = [
  { id: 'bath', title: 'Санузел' },
  { id: 'view', title: 'Вид и балкон' },
  { id: 'room', title: 'В номере' },
  { id: 'hostel', title: 'У кровати и для хостела' },
];
/** Порядок важен: первые отмеченные попадают в карточку номера */
export const ROOM_FEATURES: { id: RoomFeatureId; label: string; group: RoomFeatureGroup }[] = [
  { id: 'view_lake', label: 'Вид на озеро', group: 'view' },
  { id: 'view_mountains', label: 'Вид на горы', group: 'view' },
  { id: 'ac', label: 'Кондиционер', group: 'room' },
  { id: 'balcony', label: 'Балкон', group: 'view' },
  { id: 'terrace', label: 'Терраса', group: 'view' },
  { id: 'kitchenette', label: 'Своя кухня', group: 'room' },
  { id: 'wifi', label: 'Wi-Fi', group: 'room' },
  { id: 'tv', label: 'Телевизор', group: 'room' },
  { id: 'fridge', label: 'Холодильник', group: 'room' },
  { id: 'locker', label: 'Шкафчик с замком', group: 'hostel' },
  { id: 'bed_curtain', label: 'Шторка у кровати', group: 'hostel' },
  { id: 'bed_socket', label: 'Розетка у кровати', group: 'hostel' },
  { id: 'bed_lamp', label: 'Лампа у кровати', group: 'hostel' },
  { id: 'view_garden', label: 'Вид во двор или сад', group: 'view' },
  { id: 'heating', label: 'Отопление', group: 'room' },
  { id: 'fan', label: 'Вентилятор', group: 'room' },
  { id: 'kettle', label: 'Чайник', group: 'room' },
  { id: 'safe', label: 'Сейф', group: 'room' },
  { id: 'desk', label: 'Рабочий стол', group: 'room' },
  { id: 'wardrobe', label: 'Шкаф для одежды', group: 'room' },
  { id: 'mosquito_net', label: 'Москитная сетка', group: 'room' },
  { id: 'washer', label: 'Стиральная машина', group: 'room' },
  { id: 'shower', label: 'Душ', group: 'bath' },
  { id: 'bathtub', label: 'Ванна', group: 'bath' },
  { id: 'hairdryer', label: 'Фен', group: 'bath' },
  { id: 'towels', label: 'Полотенца', group: 'bath' },
  { id: 'toiletries', label: 'Шампунь и мыло', group: 'bath' },
  { id: 'private_entrance', label: 'Отдельный вход', group: 'hostel' },
];
export const BATH_LABEL: Record<'private' | 'shared', string> = { private: 'Санузел в номере', shared: 'Санузел на этаже' };

/** Удобства объекта, которые раньше отмечали у номера, → пункты номера */
const LEGACY_ROOM: Partial<Record<AmenityId, RoomFeatureId>> = { fast_wifi: 'wifi', air_conditioning: 'ac', tv: 'tv', heating: 'heating', kitchen: 'kitchenette', washer: 'washer' };

/** Что есть в номере, в порядке важности (с учётом старого поля amenities) */
export function roomFeatures(r: Pick<RoomType, 'features' | 'amenities'>): RoomFeatureId[] {
  const set = new Set<RoomFeatureId>(r.features ?? []);
  for (const a of r.amenities ?? []) {
    const f = LEGACY_ROOM[a];
    if (f) set.add(f);
  }
  return ROOM_FEATURES.map((f) => f.id).filter((id) => set.has(id));
}
export const roomFeatureLabel = (id: RoomFeatureId) => ROOM_FEATURES.find((f) => f.id === id)?.label ?? id;

/** Главное для карточки номера: санузел, вид, кондиционер… (до n пунктов) */
export function roomHighlights(r: Pick<RoomType, 'features' | 'amenities' | 'bath'>, n = 4): string[] {
  const out: string[] = [];
  if (r.bath) out.push(BATH_LABEL[r.bath]);
  for (const id of roomFeatures(r)) {
    if (out.length >= n) break;
    out.push(roomFeatureLabel(id));
  }
  return out.slice(0, n);
}

/* ---------- «На территории»: что доступно всем гостям объекта с номерами ---------- */
export type FacilityGroup = 'beach' | 'food' | 'rest' | 'kids' | 'service';
export const FACILITY_GROUPS: { id: FacilityGroup; title: string }[] = [
  { id: 'beach', title: 'Пляж и бассейн' },
  { id: 'food', title: 'Питание' },
  { id: 'rest', title: 'Отдых и здоровье' },
  { id: 'kids', title: 'Для детей' },
  { id: 'service', title: 'Услуги' },
];
/** Порядок важен: первые отмеченные попадают в главное на странице объекта */
export const FACILITIES: { id: FacilityId; label: string; group: FacilityGroup }[] = [
  { id: 'beach_own', label: 'Свой пляж', group: 'beach' },
  { id: 'pool_outdoor', label: 'Открытый бассейн', group: 'beach' },
  { id: 'pool_indoor', label: 'Крытый бассейн', group: 'beach' },
  { id: 'canteen', label: 'Столовая', group: 'food' },
  { id: 'restaurant', label: 'Ресторан', group: 'food' },
  { id: 'sauna', label: 'Баня или сауна', group: 'rest' },
  { id: 'wifi_area', label: 'Wi-Fi на территории', group: 'service' },
  { id: 'parking', label: 'Парковка', group: 'service' },
  { id: 'playground', label: 'Детская площадка', group: 'kids' },
  { id: 'bbq', label: 'Мангалы и беседки', group: 'food' },
  { id: 'sunbeds', label: 'Шезлонги и зонты', group: 'beach' },
  { id: 'pool_kids', label: 'Детский бассейн', group: 'beach' },
  { id: 'cafe_bar', label: 'Кафе или бар', group: 'food' },
  { id: 'shared_kitchen', label: 'Общая кухня', group: 'food' },
  { id: 'massage', label: 'Массаж и процедуры', group: 'rest' },
  { id: 'gym', label: 'Тренажёрный зал', group: 'rest' },
  { id: 'sports_ground', label: 'Спортплощадка', group: 'rest' },
  { id: 'table_tennis', label: 'Настольный теннис', group: 'rest' },
  { id: 'billiards', label: 'Бильярд', group: 'rest' },
  { id: 'kids_club', label: 'Детская комната, аниматоры', group: 'kids' },
  { id: 'reception_24', label: 'Ресепшен 24 часа', group: 'service' },
  { id: 'parking_guarded', label: 'Охраняемая парковка', group: 'service' },
  { id: 'transfer', label: 'Трансфер', group: 'service' },
  { id: 'laundry', label: 'Прачечная', group: 'service' },
  { id: 'luggage', label: 'Хранение багажа', group: 'service' },
  { id: 'elevator', label: 'Лифт', group: 'service' },
  { id: 'security', label: 'Охрана', group: 'service' },
  { id: 'medical', label: 'Медпункт', group: 'service' },
  { id: 'conference', label: 'Конференц-зал', group: 'service' },
];
export const facilityLabel = (id: FacilityId) => FACILITIES.find((f) => f.id === id)?.label ?? id;

/** Старые удобства объекта → пункты «На территории» */
const LEGACY_FACILITY: Partial<Record<AmenityId, FacilityId>> = {
  beach_first_line: 'beach_own', private_pool: 'pool_outdoor', parking: 'parking', sauna: 'sauna', bbq_area: 'bbq',
  airport_transfer: 'transfer', fast_wifi: 'wifi_area', kitchen: 'shared_kitchen', washer: 'laundry',
};

/** «На территории» в порядке важности (с учётом старых удобств объекта) */
export function facilitiesOf(p: Pick<Property, 'facilities' | 'amenities'>): Facility[] {
  const map = new Map<FacilityId, Facility>();
  for (const f of p.facilities ?? []) map.set(f.id, f);
  for (const a of p.amenities ?? []) {
    const id = LEGACY_FACILITY[a];
    if (id && !map.has(id)) map.set(id, { id });
  }
  return FACILITIES.filter((f) => map.has(f.id)).map((f) => map.get(f.id)!);
}
/** Старые удобства объекта, которых нет в «На территории» (кондиционер, ТВ…) */
export const legacyAmenitiesLeft = (p: Pick<Property, 'amenities'>) => (p.amenities ?? []).filter((a) => !LEGACY_FACILITY[a]);

/** «2 номера», «3 места» */
export function unitsLabel(r: Pick<RoomType, 'kind'>, n: number): string {
  return r.kind === 'bed' ? `${n} ${plural(n, ['место', 'места', 'мест'])}` : `${n} ${plural(n, ['номер', 'номера', 'номеров'])}`;
}

/** Что забронировано в объекте с номерами: «Стандарт × 2 номера»; пусто — объект целиком */
export function bookingRoomLabel(b: { propertyId: string; roomId?: string; units?: number }): string {
  if (!b.roomId) return '';
  const r = getProperty(b.propertyId)?.rooms?.find((x) => x.id === b.roomId);
  const n = Math.max(1, b.units ?? 1);
  if (!r) return n > 1 ? `${n} номера` : 'Номер';
  return n > 1 || r.kind === 'bed' ? `${r.name} × ${unitsLabel(r, n)}` : r.name;
}

/** Есть ли в диапазоне занятые даты */
export function rangeIsFree(propertyId: string, checkIn: string, checkOut: string): boolean {
  const blocked = getBlockedDates(propertyId);
  const n = diffDays(checkIn, checkOut);
  for (let i = 0; i < n; i++) if (blocked.has(toISODate(addDays(fromISODate(checkIn), i)))) return false;
  return true;
}

/** Ближайшие свободные даты (по умолчанию 6 ночей) */
export function suggestDates(propertyId: string, nights = 6): { checkIn: string; checkOut: string } {
  const today = startOfToday();
  for (let offset = 7; offset < 80; offset++) {
    const a = toISODate(addDays(today, offset));
    const b = toISODate(addDays(today, offset + nights));
    if (rangeIsFree(propertyId, a, b)) return { checkIn: a, checkOut: b };
  }
  return { checkIn: toISODate(addDays(today, 7)), checkOut: toISODate(addDays(today, 7 + nights)) };
}

/* ---------- Карта ---------- */

/** Радиус круга «район» на странице объекта до оплаты, м */
export const APPROX_RADIUS_M = 450;

/**
 * Примерное место: центр смещён от реального адреса на 120–250 м в стабильную сторону,
 * чтобы по кругу района нельзя было вычислить дом.
 */
export function approxLocation(p: Property): { lat: number; lng: number } {
  const s = seedOf(p.id);
  const angle = ((s % 360) * Math.PI) / 180;
  const dist = 120 + (s % 130);
  const dLat = (dist * Math.cos(angle)) / 111_320;
  const dLng = (dist * Math.sin(angle)) / (111_320 * Math.cos((p.location.lat * Math.PI) / 180));
  return { lat: p.location.lat + dLat, lng: p.location.lng + dLng };
}

/** GeoJSON-полигон круга (для слоя «район» на карте) */
export function circlePolygon(center: { lat: number; lng: number }, radiusM: number, steps = 48) {
  const coords: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    const dLat = (radiusM * Math.cos(a)) / 111_320;
    const dLng = (radiusM * Math.sin(a)) / (111_320 * Math.cos((center.lat * Math.PI) / 180));
    coords.push([center.lng + dLng, center.lat + dLat]);
  }
  return { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [coords] } };
}

/* ---------- Поездки ---------- */

export function getUpcomingTrip(): Trip {
  const today = startOfToday();
  const checkIn = toISODate(addDays(today, 3));
  const checkOut = toISODate(addDays(today, 9));
  const p = mock.properties[0];
  return {
    id: 't1',
    propertyId: p.id,
    checkIn,
    checkOut,
    guests: { adults: 2, children: 1, pets: 0 },
    total: quote(p, checkIn, checkOut).total,
    status: 'confirmed',
    wifiName: 'BeachVibe_Guest',
    wifiPassword: 'BeachVibe2026',
    address: 'Чолпон-Ата, ул. Советская, 12 (вход со стороны пляжа)',
    checkInTime: '15:00',
    checkOutTime: '11:00',
    houseRules: ['Заезд после 15:00, выезд до 11:00', 'Тишина после 23:00', 'Без вечеринок', 'Курение только на террасе'],
    recommendations: [
      { title: 'Кафе на набережной', note: 'Завтраки с видом на озеро, 300 м' },
      { title: 'Музей петроглифов', note: 'Камни с рисунками древних саков, 2 км' },
      { title: 'Прокат велосипедов', note: 'У въезда в посёлок, от 400 сом в день' },
    ],
  };
}

export function daysUntil(iso: string): number {
  return diffDays(toISODate(startOfToday()), iso);
}
