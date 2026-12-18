import type { AmenityId, CategoryId, DormGender, ExperienceId, HostListing, Property, PropertyType, RoomMeals, RoomType, Scene } from '@solnce/types';
import { canHaveRooms, experiences as catalogExperiences, getProperty, hasRooms, hostPropertyIds, regions, roomsMinPrice, settlements } from '@solnce/api-client';
import type { KapiPose } from '@/components/kapi/Kapi';

/**
 * Объявления хозяина: шаги редактора, проверки и создание.
 * Пока Supabase не подключён — объявления хранятся в браузере (store.tsx → localStorage),
 * фото — в IndexedDB (photos.ts). Таблица для Supabase: supabase/migrations/003_listings.sql.
 */

export type StepId = 'place' | 'photos' | 'about' | 'rooms' | 'amenities' | 'activities' | 'price' | 'calendar' | 'publish';

export const STEPS: { id: StepId; title: string; short: string; pose: KapiPose; optional?: boolean }[] = [
  { id: 'place', title: 'Тип и место', short: 'Место', pose: 'map' },
  { id: 'photos', title: 'Фотографии', short: 'Фото', pose: 'excursion' },
  { id: 'about', title: 'Описание', short: 'Описание', pose: 'discovery' },
  // только у пансионатов, гостевых домов, хостелов, гостиниц (stepsFor)
  { id: 'rooms', title: 'Номера', short: 'Номера', pose: 'host', optional: true },
  { id: 'amenities', title: 'Удобства', short: 'Удобства', pose: 'perfect-day', optional: true },
  { id: 'activities', title: 'Занятия рядом', short: 'Занятия', pose: 'sport-sup', optional: true },
  { id: 'price', title: 'Цена и правила', short: 'Цена', pose: 'deal' },
  { id: 'calendar', title: 'Календарь', short: 'Календарь', pose: 'waitlist', optional: true },
  { id: 'publish', title: 'Публикация', short: 'Публикация', pose: 'success' },
];

/** Подсказки Капи на каждом шаге */
export const STEP_TIPS: Record<StepId, string> = {
  place: 'Что сдаёшь и где? Точный адрес гости увидят только после подтверждения брони',
  photos: 'Фото решают всё! Добавь от 3 до 5: комната, кровать, санузел, кухня, вид. Первое станет обложкой',
  about: 'Расскажи о жилье: что рядом, чем удобно, как добраться. Пиши как другу',
  rooms: 'Заведи категории номеров — например, «Стандарт 2-местный, 8 номеров». Гости бронируют категорию, а какой номер дать — решаешь ты',
  amenities: 'Отметь, что есть. Гости часто ищут Wi-Fi, кухню, парковку и отопление',
  activities: 'Чем заняться рядом? Отметь, платно или бесплатно. Платные гости оплачивают на месте, по факту',
  price: 'Цены задаёшь ты: обычную, на выходные и на праздники. Гость платит тебе напрямую — без комиссии',
  calendar: 'Отметь даты, когда жильё занято, — на них не будут приходить запросы',
  publish: 'Проверим всё и опубликуем!',
};

export const TYPE_OPTIONS: { id: PropertyType; label: string; note: string }[] = [
  { id: 'apartment', label: 'Квартира', note: 'в городе или у озера' },
  { id: 'townhouse', label: 'Таунхаус', note: 'дом в ряду с соседями' },
  { id: 'house', label: 'Коттедж/Дом', note: 'целиком для гостей' },
  { id: 'yurt', label: 'Юрта', note: 'в горах или на берегу' },
  { id: 'tent', label: 'Палатка', note: 'кемпинг, глэмпинг' },
  { id: 'hotel', label: 'Гостиница', note: 'номера с ресепшеном' },
  { id: 'guesthouse', label: 'Гостевой дом', note: 'комнаты с хозяином' },
  { id: 'aparthotel', label: 'Апарт-отель', note: 'квартиры с сервисом' },
  { id: 'pension', label: 'Пансионат', note: 'корпуса на своей территории' },
  { id: 'recreation', label: 'Зона отдыха', note: 'домики, пляж, топчаны' },
  { id: 'hostel', label: 'Хостел', note: 'койко-места и комнаты' },
];

/** Значок типа жилья (public/icons) — в редакторе и в фильтре */
export const TYPE_ICON: Record<PropertyType, string> = {
  apartment: 'icon_apartment',
  townhouse: 'icon_townhouse',
  house: 'icon_villa',
  yurt: 'icon_yurt',
  tent: 'icon_tent',
  hotel: 'icon_hotel',
  guesthouse: 'icon_guesthouse',
  aparthotel: 'icon_aparthotel',
  pension: 'icon_pension',
  recreation: 'icon_recreation',
  hostel: 'icon_hostel',
};

export const SCENE_OPTIONS: { id: Scene; label: string }[] = [
  { id: 'beach', label: 'У озера' },
  { id: 'mountains', label: 'В горах' },
  { id: 'city', label: 'В городе' },
  { id: 'other', label: 'Своё' },
];

/** До чего считать расстояние — подсказки по месту (хозяин может вписать своё) */
export const LANDMARKS: Record<Exclude<Scene, 'beach'>, string[]> = {
  mountains: ['подъёмника', 'ущелья', 'трассы', 'центра посёлка'],
  city: ['центра', 'базара', 'автовокзала', 'парка'],
  other: ['центра', 'реки', 'трассы', 'озера'],
};

/** Подпись места: «У озера», «В горах», «В городе» или своё */
export function sceneLabel(l: { scene: Scene | null; sceneLabel?: string }): string {
  if (l.scene === 'other') return l.sceneLabel?.trim() ?? '';
  return SCENE_OPTIONS.find((s) => s.id === l.scene)?.label ?? '';
}

export const AMENITY_ORDER: AmenityId[] = [
  'fast_wifi',
  'kitchen',
  'bbq_area',
  'parking',
  'heating',
  'air_conditioning',
  'washer',
  'tv',
  'sauna',
  'private_pool',
  'beach_first_line',
  'outdoor_shower',
  'airport_transfer',
  'surf_rental',
];

export const LIMITS = {
  title: [10, 60] as const,
  description: [40, 2000] as const,
  price: [500, 500_000] as const,
  photosMin: 3,
  /** Бесплатно — 5 фото на объект; до 20 — в «Хозяин Профи» (решение 12 декабря 2026) */
  photosFree: 5,
  photosMax: 20,
  /** фото в одной категории номеров */
  roomPhotos: 5,
  /** Цена категории номеров (место в хостеле бывает дешевле 500 сом) */
  roomPrice: [100, 500_000] as const,
  roomCount: [1, 500] as const,
  roomsMax: 30,
};

const nowIso = () => new Date().toISOString();

/** Новый черновик */
export function newDraft(ownerId: string, hostName: string): HostListing {
  const id = `l-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    status: 'draft',
    ownerId,
    hostName,
    hostLanguages: ['ru'],
    hostId: `u-${ownerId}`,
    scene: null,
    settlement: '',
    address: '',
    blockedDates: [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
    title: '',
    type: 'house',
    categories: [],
    city: '',
    country: 'Кыргызстан',
    location: { lat: 42.65, lng: 77.08 },
    beachDistanceM: 500,
    pricePerNight: 0,
    rating: 0,
    reviewsCount: 0,
    tags: [],
    amenities: [],
    experiences: [],
    experiencePrices: {},
    guestsMax: 2,
    bedrooms: 1,
    beds: 1,
    baths: 1,
    areaM2: 0,
    photos: ['lagoon'],
    images: [],
    description: '',
    freeCancellation: true,
    cleaningFee: 0,
    instantBook: false,
    minNights: 1,
  };
}

/** Объект-пример хозяина → редактируемое объявление (первое изменение создаёт копию) */
export function fromProperty(p: Property, ownerId: string, hostName: string): HostListing {
  return {
    ...p,
    images: [...(p.images ?? [])],
    experiencePrices: { ...(p.experiencePrices ?? {}) },
    status: 'published',
    ownerId,
    hostName,
    scene: p.beachDistanceM <= 1000 ? 'beach' : null,
    settlement: p.city,
    address: '',
    blockedDates: [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}

/** Категории ленты выводим из ответов хозяина */
export function deriveCategories(l: HostListing): CategoryId[] {
  const c = new Set<CategoryId>();
  if (l.beachDistanceM <= 100) c.add('beachfront');
  if (l.type === 'house' || l.type === 'townhouse') c.add('villa');
  if (l.type === 'apartment') c.add('bungalow');
  if (l.amenities.includes('private_pool')) c.add('pool');
  return [...c];
}

/** Что ещё нужно заполнить на шаге (пусто — шаг готов) */
export function stepIssues(l: HostListing, step: StepId): string[] {
  const out: string[] = [];
  switch (step) {
    case 'place':
      if (!l.scene) out.push('Выберите, где находится жильё');
      else if (l.scene === 'other' && !l.sceneLabel?.trim()) out.push('Напишите, где находится жильё: например, «У реки»');
      if (!l.settlement.trim()) out.push('Укажите посёлок или город');
      else if (!isKnownSettlement(l.settlement) && !l.region) out.push(`Выберите область для «${l.settlement.trim()}»`);
      break;
    case 'photos':
      if ((l.images?.length ?? 0) < LIMITS.photosMin) out.push(`Добавьте хотя бы ${LIMITS.photosMin} фото (сейчас ${l.images?.length ?? 0})`);
      break;
    case 'about':
      if (l.title.trim().length < LIMITS.title[0]) out.push(`Название — от ${LIMITS.title[0]} символов`);
      if (l.description.trim().length < LIMITS.description[0]) out.push(`Описание — от ${LIMITS.description[0]} символов`);
      // у объекта с номерами вместимость считается по категориям
      if (!canHaveRooms(l.type) && (!Number.isFinite(l.guestsMax) || l.guestsMax < 1 || l.guestsMax > 30)) out.push('Сколько гостей можно разместить? (1–30)');
      break;
    case 'rooms':
      // пансионат, гостиница, хостел… — вместимость и цены только по категориям
      if (canHaveRooms(l.type) && !hasRooms(l)) out.push('Добавьте хотя бы одну категорию номеров');
      for (const r of l.rooms ?? []) out.push(...roomIssues(r));
      break;
    case 'price':
      // у объекта с номерами цены — в категориях
      if (canHaveRooms(l.type)) {
        if (!Number.isFinite(l.cleaningFee) || l.cleaningFee < 0) out.push('Проверьте сумму за уборку');
        break;
      }
      if (!l.pricePerNight || l.pricePerNight < LIMITS.price[0]) out.push(`Укажите цену за сутки — от ${LIMITS.price[0]} сом`);
      if (l.pricePerNight > LIMITS.price[1]) out.push('Цена за сутки слишком большая — проверьте');
      if (l.weekendPrice && (l.weekendPrice < LIMITS.price[0] || l.weekendPrice > LIMITS.price[1])) out.push(`Цена в выходные — от ${LIMITS.price[0]} сом или оставьте пустой`);
      if (!Number.isFinite(l.cleaningFee) || l.cleaningFee < 0) out.push('Проверьте сумму за уборку');
      if (l.minNights != null && (!Number.isFinite(l.minNights) || l.minNights < 1 || l.minNights > 60)) out.push('Минимум суток — от 1 до 60');
      for (const s of l.seasonalPrices ?? []) {
        const name = s.label.trim() || 'без названия';
        if (!s.from || !s.to || s.to < s.from) out.push(`Период «${name}»: проверьте даты`);
        if (!s.price || s.price < LIMITS.price[0] || s.price > LIMITS.price[1]) out.push(`Период «${name}»: укажите цену от ${LIMITS.price[0]} сом`);
      }
      // пересекающиеся периоды: непонятно, какая цена действует — просим развести даты
      {
        const ps = (l.seasonalPrices ?? []).filter((s) => s.from && s.to && s.to >= s.from);
        for (let i = 0; i < ps.length; i++)
          for (let j = i + 1; j < ps.length; j++)
            if (ps[i].from <= ps[j].to && ps[j].from <= ps[i].to)
              out.push(`Периоды «${ps[i].label.trim() || 'без названия'}» и «${ps[j].label.trim() || 'без названия'}» пересекаются — разведите даты`);
      }
      break;
    default:
      break;
  }
  return out;
}

/** Шаги редактора для этого объявления: «Номера» — только у пансионатов, гостевых домов, хостелов, гостиниц */
export function stepsFor(l: Pick<HostListing, 'type'>) {
  const rooms = canHaveRooms(l.type);
  return STEPS.filter((s) => s.id !== 'rooms' || rooms).map((s) =>
    // У пансионата, отеля, хостела удобства номера — в «Номерах», здесь — общее для всех гостей
    s.id === 'amenities' && rooms ? { ...s, title: 'На территории', short: 'Территория' } : s,
  );
}

/** Недочёты одной категории номеров */
export function roomIssues(r: RoomType): string[] {
  const out: string[] = [];
  const name = r.name.trim() || 'без названия';
  if (r.name.trim().length < 2) out.push('Назовите категорию номеров: например, «Стандарт 2-местный»');
  if (!r.count || r.count < LIMITS.roomCount[0] || r.count > LIMITS.roomCount[1]) out.push(`«${name}»: сколько таких ${r.kind === 'bed' ? 'мест' : 'номеров'}? (1–${LIMITS.roomCount[1]})`);
  if (!r.guests || r.guests < 1 || r.guests > 30) out.push(`«${name}»: сколько гостей в номере? (1–30)`);
  if (!r.price || r.price < LIMITS.roomPrice[0] || r.price > LIMITS.roomPrice[1]) out.push(`«${name}»: укажите цену за сутки — от ${LIMITS.roomPrice[0]} сом`);
  if (r.weekendPrice && (r.weekendPrice < LIMITS.roomPrice[0] || r.weekendPrice > LIMITS.roomPrice[1])) out.push(`«${name}»: цена в выходные — от ${LIMITS.roomPrice[0]} сом или оставьте пустой`);
  for (const c of r.closures ?? []) {
    if (!c.from || !c.to || c.to < c.from) out.push(`«${name}»: проверьте даты закрытых номеров`);
    if (!c.units || c.units < 1 || c.units > r.count) out.push(`«${name}»: закрыть можно от 1 до ${r.count}`);
  }
  return out;
}

export const MEALS_LABEL: Record<RoomMeals, string> = {
  none: 'Без питания',
  breakfast: 'Завтрак',
  half: 'Завтрак и ужин',
  full: 'Трёхразовое питание',
};

export const DORM_LABEL: Record<DormGender, string> = {
  mixed: 'Смешанный номер',
  female: 'Женский номер',
  male: 'Мужской номер',
};

/** Новая категория номеров. Для хостела — сразу место в общем номере */
export function newRoom(type: PropertyType): RoomType {
  const bed = type === 'hostel';
  return {
    id: `r-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    kind: bed ? 'bed' : 'room',
    ...(bed ? { dorm: 'mixed' as const } : {}),
    count: bed ? 6 : 1,
    guests: bed ? 1 : 2,
    beds: 1,
    price: 0,
    meals: 'none',
    images: [],
    amenities: [],
    closures: [],
  };
}

/** Все недочёты перед публикацией */
export function publishIssues(l: HostListing): { step: StepId; text: string }[] {
  return stepsFor(l).filter((s) => s.id !== 'publish').flatMap((s) => stepIssues(l, s.id).map((text) => ({ step: s.id, text })));
}

/** Место из нашего списка? (иначе введено вручную) */
export function isKnownSettlement(name: string): boolean {
  return settlements.some((s) => s.name.toLowerCase() === name.trim().toLowerCase());
}

/** Подготовить объявление к сохранению: город, координаты, категории */
export function normalize(l: HostListing): HostListing {
  const name = l.settlement.trim();
  const s = settlements.find((x) => x.name.toLowerCase() === name.toLowerCase());
  const r = regions.find((x) => x.name === l.region);
  // номера — только у гостиничных типов; цена «от» и вместимость считаются по категориям
  const rooms = canHaveRooms(l.type) ? (l.rooms ?? []) : [];
  const fromRooms = rooms.length
    ? {
        pricePerNight: roomsMinPrice({ rooms }),
        guestsMax: Math.max(1, Math.min(30, rooms.reduce((n, x) => n + (x.guests || 0) * (x.count || 0), 0))),
      }
    : {};
  return {
    ...l,
    rooms,
    ...fromRooms,
    // прежние типы (вилла, эко-дом, бунгало — до 17.12.2026) в старых черновиках → «Коттедж/Дом»
    type: TYPE_OPTIONS.some((t) => t.id === l.type) ? l.type : 'house',
    settlement: s?.name ?? name,
    region: s ? s.region : l.region,
    city: s?.name ?? (name || l.city),
    country: 'Кыргызстан',
    // точка, поставленная хозяином, важнее центра посёлка
    location: l.pinned ? l.location : s ? { lat: s.lat, lng: s.lng } : r ? { lat: r.lat, lng: r.lng } : l.location,
    categories: deriveCategories(l),
    // занятия, убранные из каталога, не храним
    experiences: l.experiences.filter((id) => catalogExperiences.some((e) => e.id === id)),
    tags: [l.settlement, sceneLabel(l)].filter(Boolean),
    updatedAt: nowIso(),
  };
}

export const STATUS_LABEL: Record<HostListing['status'], { text: string; cls: string }> = {
  published: { text: 'Опубликовано', cls: 'bg-teal-soft text-teal-text' },
  draft: { text: 'Черновик', cls: 'bg-sand-soft text-ink' },
  hidden: { text: 'Скрыто из поиска', cls: 'bg-line text-ink' },
  deleted: { text: 'Удалено', cls: 'bg-coral-soft text-coral-text' },
  blocked: { text: 'Снято модератором', cls: 'bg-coral-soft text-coral-text' },
};

/** Объект хозяина для списков: объявление + статистика */
export interface OwnItem {
  id: string;
  property: Property;
  listing?: HostListing;
  status: HostListing['status'];
  views: number;
  requests: number;
}

/**
 * Объекты текущего хозяина. Демо: объекты-примеры (hostPropertyIds) считаются его,
 * плюс созданные им объявления. После Supabase — запрос listings where owner_id = auth.uid().
 */
export function ownItems(listings: HostListing[], ownerId: string | undefined): OwnItem[] {
  if (!ownerId) return [];
  const mine = listings.filter((l) => l.ownerId === ownerId);
  // объекты-примеры из каталога — только у демо-хозяина (id «demo»), у новых хозяев список начинается с нуля
  const examples: OwnItem[] = (ownerId === 'demo' ? hostPropertyIds : []).flatMap((id) => {
    const l = mine.find((x) => x.id === id);
    if (l?.status === 'deleted') return [];
    const p = l ?? getProperty(id);
    if (!p) return [];
    return [{ id, property: p, listing: l, status: l?.status ?? 'published', views: 0, requests: 0 }];
  });
  const created: OwnItem[] = mine
    .filter((l) => !hostPropertyIds.includes(l.id) && l.status !== 'deleted')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((l) => ({ id: l.id, property: l, listing: l, status: l.status, views: 0, requests: 0 }));
  return [...created, ...examples];
}

/** Владелец объекта: хозяин, создавший объявление; у примеров из каталога — демо-хозяин или «чужой» хозяин */
export function propertyOwner(listings: HostListing[], id: string): string | undefined {
  const l = listings.find((x) => x.id === id && x.status !== 'deleted');
  if (l) return l.ownerId;
  const p = getProperty(id);
  if (!p) return undefined;
  return hostPropertyIds.includes(id) ? 'demo' : `host-${p.hostId}`;
}

/** Это объект текущего хозяина? */
export function isOwn(listings: HostListing[], ownerId: string | undefined, id: string): boolean {
  return ownItems(listings, ownerId).some((i) => i.id === id);
}

/** Есть ли у занятия цена хозяина */
export function experienceOwnPrice(l: HostListing, id: ExperienceId): number | undefined {
  return l.experiencePrices?.[id];
}

/**
 * «Пансионат / Частный сектор» и название пансионата — только у жилья, которое сдают внутри пансионата или отдельно:
 * дом, таунхаус, квартира, юрта. У палатки и у гостиничных типов (сами — заведение) не спрашиваем и не показываем.
 */
export const hasResortArea = (type: PropertyType) => type === 'house' || type === 'townhouse' || type === 'apartment' || type === 'yurt';
