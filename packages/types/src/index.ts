/** Общие типы предметной области «Солнце и Море». Соответствуют таблицам БД:
 * users, properties, amenities, bookings, reviews, messages, payouts. */

export type Role = 'guest' | 'host';

/** Категории ленты на главной */
export type CategoryId = 'hot' | 'beachfront' | 'villa' | 'bungalow' | 'overwater' | 'surf' | 'pool';

/** Тип жилья для фильтров */
export type PropertyType =
  | 'apartment'
  | 'townhouse'
  | 'house'
  | 'yurt'
  | 'tent'
  | 'hotel'
  | 'guesthouse'
  | 'aparthotel'
  | 'pension'
  | 'recreation'
  | 'hostel';

export type AmenityId =
  | 'private_pool'
  | 'beach_first_line'
  | 'fast_wifi'
  | 'air_conditioning'
  | 'surf_rental'
  | 'outdoor_shower'
  | 'airport_transfer'
  | 'kitchen'
  | 'parking'
  | 'heating'
  | 'sauna'
  | 'washer'
  | 'tv'
  | 'bbq_area';

export type ExperienceId =
  | 'surf_lessons'
  | 'yacht_trip'
  | 'massage'
  | 'snorkeling'
  | 'sup_rental'
  | 'bike_tour'
  | 'yoga_sunrise'
  | 'tennis'
  | 'beach_volleyball'
  | 'beach_football'
  | 'morning_run'
  | 'hot_springs'
  | 'jetski'
  | 'catamaran'
  | 'bbq'
  | 'excursion'
  | 'kids_club'
  | 'ski_rental'
  | 'gorge_hike'
  | 'horse_riding';

/** Палитра иллюстрации-заглушки вместо фото, пока нет реальных снимков */
export type PhotoTone = 'lagoon' | 'sunset' | 'sand' | 'tropic';

export interface Category {
  id: CategoryId;
  label: string;
  icon: string;
}

export interface Amenity {
  id: AmenityId;
  label: string;
}

export interface Experience {
  id: ExperienceId;
  title: string;
  price: number;
  duration: string;
}

export interface Host {
  id: string;
  name: string;
  initials: string;
  superhost: boolean;
  responseTime: string;
  languages: string[];
  /** Средняя оценка хозяина по отзывам гостей (0 — отзывов нет) */
  rating?: number;
  reviewsCount?: number;
}

/** Платная рамка с узором вокруг карточки (apps/web/src/lib/frames.ts) */
export type FrameId = 'sea' | 'lake' | 'mount' | 'snowman' | 'edel' | 'sun' | 'snow' | 'ny';

export interface Property {
  id: string;
  /** Платное выделение: рамка с узором и «Спецпредложение»; на карте — коралловый ценник */
  frame?: FrameId;
  title: string;
  type: PropertyType;
  categories: CategoryId[];
  city: string;
  country: string;
  /** Координаты объекта. Гостю до оплаты показываем только район (approxLocation) */
  location: { lat: number; lng: number };
  beachDistanceM: number;
  /** Своё место, когда scene = 'other' («У реки», «В ущелье») */
  sceneLabel?: string;
  /** Не у озера: до чего расстояние — «центра», «подъёмника» (после «до») */
  landmark?: string;
  /** Не у озера: расстояние до landmark, м */
  landmarkM?: number;
  pricePerNight: number;
  rating: number;
  reviewsCount: number;
  tags: string[];
  amenities: AmenityId[];
  experiences: ExperienceId[];
  guestsMax: number;
  bedrooms: number;
  beds: number;
  baths: number;
  areaM2: number;
  hostId: string;
  photos: PhotoTone[];
  /** URL фотографий (сейчас — тестовые снимки Pexels). Палитры photos — запасной вариант, пока фото грузится или если его нет */
  images?: string[];
  description: string;
  freeCancellation: boolean;
  cleaningFee: number;
  instantBook: boolean;
  /** Цены хозяина на занятия (иначе — цена из каталога); 0 — бесплатно для гостей */
  experiencePrices?: Partial<Record<ExperienceId, number>>;
  /** Минимум ночей */
  minNights?: number;
  /** Пансионат или дом отдыха, на территории которого жильё (видно гостям, ищется) */
  resort?: string;
  /** Где жильё: на территории пансионата или в частном секторе */
  area?: 'resort' | 'private';
  /** Цена ночи с пятницы и с субботы — задаёт хозяин; нет — обычная цена */
  weekendPrice?: number;
  /** Особые цены на даты (праздники, сезон) — задаёт хозяин */
  seasonalPrices?: SeasonalPrice[];
  /** Свои удобства хозяина (нет в общем списке) */
  customAmenities?: CustomOption[];
  /** Правила дома из списка */
  rules?: RuleId[];
  /** Свои правила хозяина */
  customRules?: CustomOption[];
  /** Свои занятия хозяина (нет в каталоге) */
  customExperiences?: CustomExperience[];
  /** Доплаты хозяина по договорённости (питомец, трансфер, ранний заезд…) */
  customFees?: CustomOption[];
  /**
   * Категории номеров (пансионат, гостевой дом, хостел, гостиница…). Пусто — объявление сдаётся целиком, как раньше.
   * Есть категории — гость бронирует категорию и число номеров (мест), цена и вместимость — из категории.
   */
  rooms?: RoomType[];
  /** «На территории» (пансионат, отель, хостел…): что доступно всем гостям; paid — за доплату */
  facilities?: Facility[];
}

/** Что есть на территории объекта с номерами */
export type FacilityId =
  | 'beach_own' | 'sunbeds' | 'pool_outdoor' | 'pool_indoor' | 'pool_kids'
  | 'canteen' | 'restaurant' | 'cafe_bar' | 'shared_kitchen' | 'bbq'
  | 'sauna' | 'massage' | 'gym' | 'sports_ground' | 'table_tennis' | 'billiards'
  | 'playground' | 'kids_club'
  | 'reception_24' | 'wifi_area' | 'parking' | 'parking_guarded' | 'transfer' | 'laundry'
  | 'luggage' | 'elevator' | 'security' | 'medical' | 'conference';
export interface Facility {
  id: FacilityId;
  /** За доплату (иначе бесплатно для гостей) */
  paid?: boolean;
}

/** Номер целиком или место в общем номере (хостел) */
export type RoomKind = 'room' | 'bed';
/** Общий номер хостела: смешанный, женский, мужской */
export type DormGender = 'mixed' | 'female' | 'male';
/** Питание, включённое в цену категории */
export type RoomMeals = 'none' | 'breakfast' | 'half' | 'full';
/** Кровать в номере: двуспальная, односпальная, двухъярусная, диван-кровать */
export type BedKind = 'double' | 'single' | 'bunk' | 'sofa';
/** Санузел: в номере или общий на этаже */
export type RoomBath = 'private' | 'shared';
/** Что есть в номере (свой список, не удобства объекта) */
export type RoomFeatureId =
  | 'shower' | 'bathtub' | 'hairdryer' | 'towels' | 'toiletries'
  | 'view_lake' | 'view_mountains' | 'view_garden' | 'balcony' | 'terrace'
  | 'ac' | 'heating' | 'fan' | 'wifi' | 'tv' | 'fridge' | 'kettle' | 'safe' | 'desk' | 'wardrobe' | 'mosquito_net' | 'kitchenette' | 'washer'
  | 'locker' | 'bed_socket' | 'bed_lamp' | 'bed_curtain' | 'private_entrance';

/** Хозяин закрыл часть номеров категории на даты (ремонт, гости не через Uplace) */
export interface RoomClosure {
  id: string;
  from: string; // YYYY-MM-DD, первая закрытая ночь
  to: string; // YYYY-MM-DD, последняя закрытая ночь (включительно)
  /** Сколько номеров (мест) закрыто */
  units: number;
}

/** Категория номеров: «Стандарт 2-местный, 8 номеров» или «Место в 6-местном номере, 12 мест» */
export interface RoomType {
  id: string;
  name: string;
  kind: RoomKind;
  /** Только для мест в общем номере */
  dorm?: DormGender;
  /** Сколько таких номеров (для мест — сколько мест) */
  count: number;
  /** Гостей в одном номере (для места — 1) */
  guests: number;
  /** Всего кроватей (сумма bedding, если он задан) */
  beds: number;
  /** Какие кровати: { double: 1 } — «1 двуспальная», { single: 2 } — «2 односпальные» */
  bedding?: Partial<Record<BedKind, number>>;
  /** Санузел в номере или на этаже */
  bath?: RoomBath;
  /** Что есть в номере */
  features?: RoomFeatureId[];
  areaM2?: number;
  /** Цена за сутки — за номер целиком или за одно место */
  price: number;
  weekendPrice?: number;
  seasonalPrices?: SeasonalPrice[];
  meals: RoomMeals;
  /** Фото категории: загруженные в категории или выбранные из фото объекта */
  images: string[];
  /** Старое поле: удобства объекта, отмеченные у номера (новые номера — features) */
  amenities: AmenityId[];
  description?: string;
  closures?: RoomClosure[];
}

/** Правила дома из готового списка */
export type RuleId = 'no_smoking' | 'no_parties' | 'quiet_hours' | 'pets_ok' | 'no_pets' | 'checkin_14' | 'checkout_12';

/** Свой пункт хозяина: удобство или правило. icon — поза Капи, которую хозяин выбрал значком */
export interface CustomOption {
  id: string;
  label: string;
  icon: string;
  /** Для доплат: сумма в сомах */
  price?: number;
}

/** Своё занятие хозяина */
export interface CustomExperience {
  id: string;
  title: string;
  duration: string;
  /** цена в сомах; 0 — бесплатно для гостей */
  price: number;
  icon: string;
}

/** Особая цена хозяина на период (включительно) */
export interface SeasonalPrice {
  id: string;
  /** Название для хозяина и подсказки гостю: «Новый год», «Июль» */
  label: string;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  price: number;
}

/** Где жильё: пляж, горы или город (от этого зависит образ Капи и подборки) */
/** Где жильё: у озера, в горах, в городе или своё (подпись — sceneLabel) */
export type Scene = 'beach' | 'mountains' | 'city' | 'other';

/** Статус объявления хозяина: черновик → опубликовано ⇄ скрыто; удалённые объекты-примеры — deleted */
/** blocked — снято администратором (хозяин сам вернуть в поиск не может) */
export type ListingStatus = 'draft' | 'published' | 'hidden' | 'deleted' | 'blocked';

/** Решение модератора по объявлению */
export interface Moderation {
  /** Причина снятия — её видит хозяин */
  reason: string;
  at: string;
  /** Хозяин исправил и просит проверить снова */
  recheckRequested?: boolean;
  recheckAt?: string;
}

/**
 * Объявление, которое хозяин создал или изменил в приложении.
 * Пока Supabase не подключён — хранится в браузере (см. apps/web/src/lib/listings.ts).
 */
export interface HostListing extends Property {
  status: ListingStatus;
  /** Снято администратором: причина и запрос на повторную проверку */
  moderation?: Moderation;
  /** id пользователя-хозяина */
  ownerId: string;
  /** Имя хозяина для карточки «Хозяин — …» */
  hostName: string;
  /** На каких языках говорит хозяин — коды из HOST_LANGUAGES (ky, ru, en…) */
  hostLanguages?: string[];
  /** Рейтинг хозяина по всем его объектам (из базы) */
  hostRating?: number;
  hostReviewsCount?: number;
  scene: Scene | null;
  /** Посёлок или город (из списка или введённый вручную) */
  settlement: string;
  /** Область — для места, введённого вручную (по ней ставим район на карте) */
  region?: string;
  /** Точный адрес — гость увидит после подтверждения брони */
  address: string;
  /** Хозяин сам поставил точку на карте: location — точное место, а не центр посёлка */
  pinned?: boolean;
  /** Как добраться (для мест без адреса) — гость увидит после подтверждения брони */
  directions?: string;
  /** Занятые даты YYYY-MM-DD, отмеченные хозяином */
  blockedDates: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  propertyId: string;
  author: string;
  date: string;
  rating: number;
  text: string;
}

export interface Guests {
  adults: number;
  children: number;
  pets: number;
}

/**
 * Жизненный цикл брони (бесплатная версия):
 * pending — гость отправил запрос, хозяин договаривается в чате;
 * confirmed — хозяин подтвердил бронь; cancelled — хозяин отменил (не договорились);
 * completed — поездка прошла.
 */
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';

export interface Booking {
  id: string;
  propertyId: string;
  checkIn: string; // YYYY-MM-DD
  checkOut: string;
  guests: Guests;
  /** Ориентировочная стоимость, сом (оплата напрямую хозяину) */
  total: number;
  status: BookingStatus;
  /** Имя гостя — показывается хозяину в запросе */
  guestName?: string;
  /** Сообщение гостя к запросу */
  message?: string;
  /** Гибкость дат: ±N дней */
  flexDays?: number;
  /** Кто отправил запрос (id профиля) — гость видит свои запросы, хозяин — запросы к своим объектам */
  guestId?: string;
  /** Хозяин (id профиля) — остаётся в брони и после удаления объявления */
  hostId?: string;
  /** Когда отправлен (ISO) — для статистики хозяина */
  createdAt?: string;
  /** Бронь по персональному предложению хозяина (цена только для этого гостя) */
  offerId?: string;
  /** Категория номеров (у пансионатов, хостелов и т. п.) и сколько номеров или мест */
  roomId?: string;
  units?: number;
  /** Гость попросил отменить подтверждённую бронь (ISO) — ждёт решения хозяина */
  cancelRequestedAt?: string;
  /** Причина отмены — от гостя или от поддержки */
  cancelReason?: string;
  /** Кто отменил: гость (отозвал запрос или хозяин принял его просьбу), хозяин или поддержка (миграция 056) */
  cancelledBy?: 'guest' | 'host' | 'support';
  /** Объявление на момент запроса — остаётся в истории, если хозяин удалит объявление */
  listingTitle?: string;
  listingCity?: string;
  listingPhoto?: string;
  /** Объявление удалено хозяином (не путать со скрытым: его гость тоже не видит, но бронь и чат действуют) */
  listingDeleted?: boolean;
}

export interface Trip extends Booking {
  wifiName: string;
  wifiPassword: string;
  address: string;
  checkInTime: string;
  checkOutTime: string;
  houseRules: string[];
  recommendations: { title: string; note: string }[];
}

export interface Message {
  id: string;
  from: 'me' | 'them';
  text: string;
  /** Перевод на русский, если сообщение пришло на другом языке */
  translation?: string;
  time: string;
  attachment?: { kind: 'pdf' | 'photo' | 'location'; name: string };
}

export interface Conversation {
  id: string;
  propertyId: string;
  withName: string;
  withInitials: string;
  bookingLabel: string;
  unread: number;
  messages: Message[];
}

export type Period = '7d' | '30d' | 'season' | 'year';

/** Статистика хозяина (бесплатная версия): просмотры и запросы, без доходов */
export interface HostStats {
  period: Period;
  views: number;
  /** Рост просмотров к прошлому периоду, % */
  viewsDelta: number;
  requests: number;
  /** Рост запросов к прошлому периоду, штук */
  requestsDelta: number;
  /** Доля запросов, на которые хозяин ответил, % */
  responseRate: number;
  guestRating: number;
  chart: { label: string; views: number; requests: number }[];
}

export interface BookingRequest {
  id: string;
  propertyId: string;
  guestName: string;
  dates: string;
  guests: string;
  /** Ориентировочная стоимость проживания, сом (оплата напрямую хозяину) */
  total: number;
  message: string;
}

/** Валюта отображения цен. Цены хранятся в сомах, доллары — пересчёт */
export type Currency = 'KGS' | 'USD' | 'KZT' | 'RUB';

export interface UserProfile {
  id: string;
  name: string;
  initials: string;
  /** Вход без SMS: Google, Telegram или код на почту */
  email: string;
  authProvider: 'google' | 'telegram' | 'email';
  phone: string;
  language: string;
  currency: Currency;
}

export interface SearchFilters {
  query?: string;
  category?: CategoryId | null;
  priceMin?: number;
  priceMax?: number;
  types?: PropertyType[];
  amenities?: AmenityId[];
  freeCancellation?: boolean;
  guests?: number;
  /** Даты поездки 'YYYY-MM-DD': остаются только свободные объекты */
  checkIn?: string | null;
  checkOut?: string | null;
}
