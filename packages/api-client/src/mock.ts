import type {
  Amenity,
  BookingRequest,
  Category,
  Conversation,
  Experience,
  Host,
  HostStats,
  Property,
  Review,
  RuleId,
  UserProfile,
} from '@solnce/types';

export const categories: Category[] = [
  // «Горящие» — свободно в ближайшие 7 дней; позже — платное «Горящее окно» наверху подборки
  { id: 'hot', label: 'Горящие', icon: 'icon_hot' },
  { id: 'beachfront', label: 'Первая линия', icon: 'icon_beachfront' },
  // id прежние (сохранённые радары и ссылки не ломаются), подборка — по типу жилья, см. matchesCategory
  { id: 'villa', label: 'Коттеджи', icon: 'icon_villa' },
  { id: 'bungalow', label: 'Квартиры', icon: 'icon_apartment' },
  { id: 'overwater', label: 'Отели', icon: 'icon_hotel' },
];

/** Типы жилья в фильтре — те же, что хозяин выбирает в объявлении (TYPE_OPTIONS), во множественном числе */
export const propertyTypes = [
  { id: 'house', label: 'Коттеджи' },
  { id: 'apartment', label: 'Квартиры' },
  { id: 'guesthouse', label: 'Гостевые дома' },
  { id: 'villa', label: 'Виллы' },
  { id: 'yurt', label: 'Юрты' },
  { id: 'eco', label: 'Эко-дома' },
] as const;

/** Правила дома из готового списка (хозяин может добавить свои) */
export const houseRules: { id: RuleId; label: string }[] = [
  { id: 'no_smoking', label: 'Не курить в доме' },
  { id: 'no_parties', label: 'Без вечеринок' },
  { id: 'quiet_hours', label: 'Тишина после 23:00' },
  { id: 'pets_ok', label: 'Можно с животными' },
  { id: 'no_pets', label: 'Без животных' },
  { id: 'checkin_14', label: 'Заезд с 14:00' },
  { id: 'checkout_12', label: 'Выезд до 12:00' },
];

/** Области и районы — для места, которого нет в списке (координаты центра, чтобы показать район на карте) */
export const regions: { name: string; lat: number; lng: number }[] = [
  { name: 'Иссык-Куль, северный берег', lat: 42.64, lng: 77.08 },
  { name: 'Иссык-Куль, южный берег', lat: 42.15, lng: 77.2 },
  { name: 'Иссык-Куль, восток', lat: 42.49, lng: 78.39 },
  { name: 'Иссык-Куль, запад', lat: 42.46, lng: 76.19 },
  { name: 'Бишкек', lat: 42.8746, lng: 74.6122 },
  { name: 'Чуй', lat: 42.8, lng: 75.3 },
  { name: 'Нарын', lat: 41.43, lng: 75.99 },
  { name: 'Талас', lat: 42.52, lng: 72.24 },
  { name: 'Джалал-Абад', lat: 40.93, lng: 73.0 },
  { name: 'Ош', lat: 40.5283, lng: 72.7985 },
  { name: 'Баткен', lat: 40.06, lng: 70.82 },
];

/** Посёлки и города для объявлений (Иссык-Куль, горы, города). Координаты — центр населённого пункта */
export const settlements: { name: string; lat: number; lng: number; scene: 'beach' | 'mountains' | 'city'; region: string }[] = [
  { name: 'Чолпон-Ата', lat: 42.6491, lng: 77.0828, scene: 'beach', region: 'Иссык-Куль, северный берег' },
  { name: 'Бостери', lat: 42.6435, lng: 77.1773, scene: 'beach', region: 'Иссык-Куль, северный берег' },
  { name: 'Кара-Ой (Долинка)', lat: 42.6405, lng: 77.0122, scene: 'beach', region: 'Иссык-Куль, северный берег' },
  { name: 'Бактуу-Долоноту', lat: 42.6412, lng: 77.2602, scene: 'beach', region: 'Иссык-Куль, северный берег' },
  { name: 'Сары-Ой', lat: 42.6337, lng: 76.8722, scene: 'beach', region: 'Иссык-Куль, северный берег' },
  { name: 'Чок-Тал', lat: 42.6188, lng: 76.7706, scene: 'beach', region: 'Иссык-Куль, северный берег' },
  { name: 'Тамчы', lat: 42.5531, lng: 76.6656, scene: 'beach', region: 'Иссык-Куль, северный берег' },
  { name: 'Балыкчы', lat: 42.4607, lng: 76.1872, scene: 'beach', region: 'Иссык-Куль, запад' },
  { name: 'Каджи-Сай', lat: 42.1414, lng: 77.1797, scene: 'beach', region: 'Иссык-Куль, южный берег' },
  { name: 'Боконбаево', lat: 42.1208, lng: 76.9921, scene: 'beach', region: 'Иссык-Куль, южный берег' },
  { name: 'Тосор', lat: 42.1733, lng: 77.4372, scene: 'beach', region: 'Иссык-Куль, южный берег' },
  { name: 'Каракол', lat: 42.4907, lng: 78.3936, scene: 'mountains', region: 'Иссык-Куль, восток' },
  { name: 'Джеты-Огуз', lat: 42.33, lng: 78.23, scene: 'mountains', region: 'Иссык-Куль, восток' },
  { name: 'Кочкор', lat: 42.2153, lng: 75.7542, scene: 'mountains', region: 'Нарын' },
  { name: 'Нарын', lat: 41.4287, lng: 75.9911, scene: 'mountains', region: 'Нарын' },
  { name: 'Чон-Кемин', lat: 42.8, lng: 76.33, scene: 'mountains', region: 'Чуй' },
  { name: 'Ала-Арча', lat: 42.64, lng: 74.49, scene: 'mountains', region: 'Чуй' },
  { name: 'Арсланбоб', lat: 41.3369, lng: 72.9347, scene: 'mountains', region: 'Джалал-Абад' },
  { name: 'Бишкек', lat: 42.8746, lng: 74.6122, scene: 'city', region: 'Бишкек' },
  { name: 'Ош', lat: 40.5283, lng: 72.7985, scene: 'city', region: 'Ош' },
];

export const amenities: Amenity[] = [
  { id: 'private_pool', label: 'Личный бассейн' },
  { id: 'beach_first_line', label: 'Пляж, 1-я линия' },
  { id: 'fast_wifi', label: 'Быстрый Wi-Fi' },
  { id: 'air_conditioning', label: 'Кондиционер' },
  { id: 'surf_rental', label: 'Прокат серфов' },
  { id: 'outdoor_shower', label: 'Летний душ' },
  { id: 'airport_transfer', label: 'Трансфер из аэропорта' },
  { id: 'kitchen', label: 'Кухня' },
  { id: 'parking', label: 'Парковка' },
  { id: 'heating', label: 'Отопление' },
  { id: 'sauna', label: 'Баня или сауна' },
  { id: 'washer', label: 'Стиральная машина' },
  { id: 'tv', label: 'Телевизор' },
  { id: 'bbq_area', label: 'Барбекю-зона' },
];

export const experiences: Experience[] = [
  { id: 'surf_lessons', title: 'Уроки серфинга', price: 4500, duration: '2 часа' },
  { id: 'yacht_trip', title: 'Морская прогулка на яхте', price: 12000, duration: '4 часа' },
  { id: 'snorkeling', title: 'Дайвинг и снорклинг', price: 3500, duration: '3 часа' },
  { id: 'sup_rental', title: 'Прогулка на сапборде', price: 800, duration: '1 час' },
  { id: 'bike_tour', title: 'Велопрогулка вдоль берега', price: 1500, duration: '3 часа' },
  { id: 'yoga_sunrise', title: 'Йога на рассвете', price: 1000, duration: '1 час' },
  { id: 'tennis', title: 'Теннисный корт', price: 1200, duration: '1 час' },
  { id: 'beach_volleyball', title: 'Пляжный волейбол', price: 0, duration: '' },
  { id: 'beach_football', title: 'Футбол на пляже', price: 0, duration: '' },
  { id: 'morning_run', title: 'Пробежка с тренером', price: 700, duration: '1 час' },
  { id: 'hot_springs', title: 'Горячие источники', price: 800, duration: '2 часа' },
  { id: 'jetski', title: 'Гидроцикл', price: 2500, duration: '20 минут' },
  { id: 'catamaran', title: 'Катамаран', price: 600, duration: '1 час' },
  { id: 'bbq', title: 'Мангал и место для шашлыка', price: 0, duration: 'по договорённости' },
  { id: 'excursion', title: 'Экскурсия по окрестностям', price: 2000, duration: '4 часа' },
  { id: 'kids_club', title: 'Детская площадка и аниматор', price: 0, duration: '' },
  { id: 'ski_rental', title: 'Прокат лыж и сноуборда', price: 1500, duration: 'день' },
  { id: 'gorge_hike', title: 'Поход в ущелье', price: 1500, duration: '5 часов' },
  { id: 'horse_riding', title: 'Конная прогулка', price: 2000, duration: '2 часа' },
];

export const hosts: Host[] = [
  { id: 'h1', name: 'Ана', initials: 'А', superhost: true, responseTime: 'отвечает в течение часа', languages: ['испанский', 'английский'] },
  { id: 'h2', name: 'Кетут', initials: 'К', superhost: true, responseTime: 'отвечает за 30 минут', languages: ['индонезийский', 'английский'] },
  { id: 'h3', name: 'Ирина', initials: 'И', superhost: false, responseTime: 'отвечает в течение 3 часов', languages: ['русский'] },
  { id: 'h4', name: 'Сомчай', initials: 'С', superhost: true, responseTime: 'отвечает в течение часа', languages: ['тайский', 'английский'] },
  { id: 'h5', name: 'Нимал', initials: 'Н', superhost: false, responseTime: 'отвечает в течение дня', languages: ['сингальский', 'английский'] },
];

export const properties: Property[] = [
  {
    id: 'morskoy-briz',
    title: 'Вилла «Морской бриз»',
    type: 'villa',
    categories: ['beachfront', 'villa', 'pool'],
    city: 'Тулум',
    country: 'Мексика',
    location: { lat: 20.1952, lng: -87.4381 },
    beachDistanceM: 50,
    pricePerNight: 26000,
    rating: 4.96,
    reviewsCount: 124,
    tags: ['Прямой выход к морю', 'Инфинити-бассейн'],
    amenities: ['private_pool', 'beach_first_line', 'fast_wifi', 'air_conditioning', 'outdoor_shower', 'kitchen'],
    experiences: ['surf_lessons', 'yacht_trip', 'sup_rental', 'yoga_sunrise', 'beach_volleyball', 'jetski', 'bbq'],
    guestsMax: 6,
    bedrooms: 3,
    beds: 4,
    baths: 2,
    areaM2: 180,
    hostId: 'h1',
    photos: ['sunset', 'lagoon', 'sand', 'tropic'],
    description:
      'Белая вилла в пятидесяти метрах от бирюзовой воды Карибского моря. Инфинити-бассейн смотрит на океан, по утрам слышно прибой. Три спальни с кондиционерами, открытая кухня и терраса с шезлонгами.',
    freeCancellation: true,
    cleaningFee: 8000,
    instantBook: true,
  },
  {
    id: 'cabana-ana',
    title: 'Кабана «Тихая бухта»',
    type: 'bungalow',
    categories: ['beachfront', 'bungalow'],
    city: 'Тулум',
    country: 'Мексика',
    location: { lat: 20.1618, lng: -87.4553 },
    beachDistanceM: 0,
    pricePerNight: 18500,
    rating: 4.95,
    reviewsCount: 84,
    tags: ['Свой пляж', 'Летний душ'],
    amenities: ['beach_first_line', 'outdoor_shower', 'fast_wifi', 'surf_rental'],
    experiences: ['surf_lessons', 'snorkeling', 'sup_rental', 'beach_football', 'catamaran', 'hot_springs'],
    guestsMax: 2,
    bedrooms: 1,
    beds: 1,
    baths: 1,
    areaM2: 45,
    hostId: 'h1',
    photos: ['sand', 'tropic', 'lagoon'],
    description:
      'Бунгало под соломенной крышей прямо на песке. Гамак, душ под открытым небом и доска для серфинга в аренду. Для двоих, кто хочет просыпаться у самой воды.',
    freeCancellation: true,
    cleaningFee: 3000,
    instantBook: true,
  },
  {
    id: 'changu-surf',
    title: 'Серф-лодж «Волна»',
    type: 'eco',
    categories: ['surf', 'bungalow'],
    city: 'Чангу, Бали',
    country: 'Индонезия',
    location: { lat: -8.6531, lng: 115.1309 },
    beachDistanceM: 300,
    pricePerNight: 9800,
    rating: 4.88,
    reviewsCount: 211,
    tags: ['Для серферов', 'Быстрый Wi-Fi'],
    amenities: ['surf_rental', 'fast_wifi', 'kitchen', 'outdoor_shower', 'airport_transfer'],
    experiences: ['surf_lessons', 'bike_tour', 'morning_run', 'gorge_hike', 'horse_riding'],
    guestsMax: 3,
    bedrooms: 1,
    beds: 2,
    baths: 1,
    areaM2: 52,
    hostId: 'h2',
    photos: ['tropic', 'sunset', 'sand'],
    description:
      'Эко-лодж из бамбука в пяти минутах от лучших волн Бату-Болонга. Стойка для досок, рабочее место с быстрым интернетом, утренний смузи-боул от хозяина.',
    freeCancellation: false,
    cleaningFee: 1500,
    instantBook: true,
  },
  {
    id: 'ubud-pool',
    title: 'Вилла с бассейном в джунглях',
    type: 'villa',
    categories: ['villa', 'pool'],
    city: 'Улувату, Бали',
    country: 'Индонезия',
    location: { lat: -8.8148, lng: 115.0876 },
    beachDistanceM: 1200,
    pricePerNight: 21000,
    rating: 4.91,
    reviewsCount: 67,
    tags: ['Личный бассейн', 'Вид на океан'],
    amenities: ['private_pool', 'air_conditioning', 'fast_wifi', 'kitchen', 'parking', 'airport_transfer'],
    experiences: ['yacht_trip', 'yoga_sunrise', 'tennis', 'hot_springs', 'excursion'],
    guestsMax: 4,
    bedrooms: 2,
    beds: 2,
    baths: 2,
    areaM2: 140,
    hostId: 'h2',
    photos: ['lagoon', 'tropic', 'sunset'],
    description:
      'Вилла на скале над океаном: бассейн с панорамным видом, две спальни-люкс и балийский завтрак каждое утро. Тихо, приватно, закаты прямо с террасы.',
    freeCancellation: true,
    cleaningFee: 5000,
    instantBook: false,
  },
  {
    id: 'sochi-apart',
    title: 'Апартаменты с видом на море',
    type: 'apartment',
    categories: ['beachfront'],
    city: 'Сочи',
    country: 'Россия',
    location: { lat: 43.5768, lng: 39.7237 },
    beachDistanceM: 150,
    pricePerNight: 7500,
    rating: 4.79,
    reviewsCount: 158,
    tags: ['Панорамные окна', 'Рядом набережная'],
    amenities: ['air_conditioning', 'fast_wifi', 'kitchen', 'parking'],
    experiences: ['yacht_trip', 'tennis', 'morning_run', 'ski_rental', 'kids_club'],
    guestsMax: 4,
    bedrooms: 1,
    beds: 2,
    baths: 1,
    areaM2: 58,
    hostId: 'h3',
    photos: ['lagoon', 'sand', 'sunset'],
    description:
      'Светлые апартаменты на двенадцатом этаже: море видно из спальни и с кухни. До пляжа и набережной — три минуты пешком, в доме подземная парковка.',
    freeCancellation: true,
    cleaningFee: 1500,
    instantBook: true,
  },
  {
    id: 'phuket-overwater',
    title: 'Дом на воде «Лагуна»',
    type: 'bungalow',
    categories: ['overwater', 'bungalow', 'beachfront'],
    city: 'Пхукет',
    country: 'Таиланд',
    location: { lat: 7.8964, lng: 98.2931 },
    beachDistanceM: 0,
    pricePerNight: 32000,
    rating: 4.97,
    reviewsCount: 49,
    tags: ['Над лагуной', 'Стеклянный пол'],
    amenities: ['beach_first_line', 'air_conditioning', 'fast_wifi', 'outdoor_shower', 'airport_transfer'],
    experiences: ['snorkeling', 'yacht_trip', 'sup_rental', 'beach_volleyball', 'jetski', 'catamaran'],
    guestsMax: 2,
    bedrooms: 1,
    beds: 1,
    baths: 1,
    areaM2: 70,
    hostId: 'h4',
    photos: ['lagoon', 'sunset', 'tropic'],
    description:
      'Бунгало на сваях над тёплой лагуной: стеклянный пол, лесенка прямо в воду и завтрак, который привозят на лодке. Для особенного повода.',
    freeCancellation: false,
    cleaningFee: 6000,
    instantBook: false,
  },
  {
    id: 'weligama-eco',
    title: 'Эко-дом у залива',
    type: 'eco',
    categories: ['surf', 'beachfront'],
    city: 'Велигама',
    country: 'Шри-Ланка',
    location: { lat: 5.9726, lng: 80.4311 },
    beachDistanceM: 80,
    pricePerNight: 6200,
    rating: 4.84,
    reviewsCount: 93,
    tags: ['Серф-спот рядом', 'Завтрак включён'],
    amenities: ['surf_rental', 'outdoor_shower', 'fast_wifi', 'beach_first_line'],
    experiences: ['surf_lessons', 'snorkeling', 'yoga_sunrise', 'bike_tour', 'beach_football', 'gorge_hike', 'bbq'],
    guestsMax: 2,
    bedrooms: 1,
    beds: 1,
    baths: 1,
    areaM2: 35,
    hostId: 'h5',
    photos: ['sand', 'tropic', 'lagoon'],
    description:
      'Небольшой дом из дерева и камня у спокойного залива — идеально для первых уроков серфинга. Хозяин сам ведёт занятия и знает лучшие кафе с роти.',
    freeCancellation: true,
    cleaningFee: 1000,
    instantBook: true,
  },
  {
    id: 'anapa-house',
    title: 'Семейный дом у моря',
    type: 'villa',
    categories: ['villa', 'pool'],
    city: 'Анапа',
    country: 'Россия',
    location: { lat: 44.8994, lng: 37.3127 },
    beachDistanceM: 400,
    pricePerNight: 12500,
    rating: 4.82,
    reviewsCount: 76,
    tags: ['Для семьи', 'Бассейн с подогревом'],
    amenities: ['private_pool', 'air_conditioning', 'kitchen', 'parking', 'fast_wifi'],
    experiences: ['yacht_trip', 'bike_tour', 'beach_volleyball', 'kids_club', 'excursion', 'horse_riding'],
    guestsMax: 8,
    bedrooms: 4,
    beds: 5,
    baths: 2,
    areaM2: 210,
    hostId: 'h3',
    photos: ['sunset', 'sand', 'lagoon'],
    description:
      'Двухэтажный дом с садом и бассейном с подогревом, до песчаного пляжа — пять минут пешком. Мангальная зона, детская площадка и место для двух машин.',
    freeCancellation: true,
    cleaningFee: 3500,
    instantBook: true,
  },
];

/**
 * ТЕСТОВЫЕ ФОТО — только для разработки и демонстрации.
 * Бесплатные снимки Pexels (pexels.com/license), подгружаются по ссылке.
 * На реальных объектах заменятся фото, загруженными хозяевами.
 */
export function testPhoto(id: number, width = 1200): string {
  return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;
}

const TEST_PHOTOS: Record<string, number[]> = {
  'morskoy-briz': [31817157, 1268871, 24807132, 29000313],
  'cabana-ana': [11481553, 4226159, 8382063],
  'changu-surf': [3660188, 10508877, 3646734],
  'ubud-pool': [2480608, 4917176, 4940760],
  'sochi-apart': [6775268, 18946698, 12715501],
  'phuket-overwater': [1724430, 30037427, 1287460],
  'weligama-eco': [1172518, 1179156, 30821349],
  'anapa-house': [20200291, 8134745, 2476632],
};

for (const p of properties) {
  const ids = TEST_PHOTOS[p.id];
  if (ids) p.images = ids.map((id) => testPhoto(id));
}

/** Фото для подборок на главной (тоже тестовые) */
export const collectionPhotos = {
  coves: testPhoto(34095820),
  hot: testPhoto(30037427),
  surf: testPhoto(10508877),
};

export const reviews: Review[] = [
  { id: 'r1', propertyId: 'morskoy-briz', author: 'Мария', date: 'октябрь 2026', rating: 5, text: 'Лучший отпуск за много лет. Бассейн с видом на океан — как на открытке, Ана встретила и всё показала.' },
  { id: 'r2', propertyId: 'morskoy-briz', author: 'Дмитрий', date: 'сентябрь 2026', rating: 5, text: 'Чисто, тихо, до воды 50 шагов. Заселение без ожидания — Ана всё объяснила заранее.' },
  { id: 'r3', propertyId: 'morskoy-briz', author: 'Елена', date: 'август 2026', rating: 4.8, text: 'Прекрасная вилла, единственное — в сезон много водорослей на пляже, но хозяйка предупредила заранее.' },
  { id: 'r4', propertyId: 'changu-surf', author: 'Артём', date: 'ноябрь 2026', rating: 5, text: 'Идеально для серфинга и удалённой работы: интернет летает, до спота пять минут.' },
];

export const currentUser: UserProfile = {
  id: 'u1',
  name: 'Михаил',
  initials: 'М',
  email: 'mikhail@example.com',
  authProvider: 'google',
  phone: '+996 555 123 456',
  language: 'Русский',
  currency: 'KGS',
};

export const conversations: Conversation[] = [
  {
    id: 'c1',
    propertyId: 'morskoy-briz',
    withName: 'Ана',
    withInitials: 'А',
    bookingLabel: 'Вилла «Морской бриз»',
    unread: 1,
    messages: [
      { id: 'm1', from: 'them', text: '¡Hola, Mijaíl! Te esperamos. ¿A qué hora llegan?', translation: 'Здравствуйте, Михаил! Ждём вас. Во сколько вы приедете?', time: '10:12' },
      { id: 'm2', from: 'me', text: 'Здравствуйте! Прилетаем в 14:00, будем на вилле около 16:00. Подскажите пароль от Wi-Fi?', time: '10:20' },
      { id: 'm3', from: 'them', text: 'Wi-Fi: BeachVibe_Guest, contraseña: BeachVibe2026. Te envío las instrucciones.', translation: 'Wi-Fi: BeachVibe_Guest, пароль: BeachVibe2026. Отправляю инструкцию.', time: '10:25' },
      { id: 'm4', from: 'them', text: 'Инструкция по заселению', time: '10:26', attachment: { kind: 'pdf', name: 'Инструкция по заселению.pdf' } },
    ],
  },
  {
    id: 'c2',
    propertyId: 'changu-surf',
    withName: 'Кетут',
    withInitials: 'К',
    bookingLabel: 'Серф-лодж «Волна»',
    unread: 0,
    messages: [
      { id: 'm5', from: 'me', text: 'Можно взять доску для начинающих?', time: 'вчера' },
      { id: 'm6', from: 'them', text: 'Sure! I have a soft-top 8\'0" waiting for you.', translation: 'Конечно! Для вас уже готова мягкая доска 8 футов.', time: 'вчера' },
    ],
  },
];

export const quickTemplates = ['Во сколько можно заехать?', 'Какой пароль от Wi-Fi?', 'Как доехать из аэропорта?', 'Можно поздний выезд?'];

/** Статистика хозяина в бесплатной версии: просмотры и запросы (без доходов) */
export const hostStatsByPeriod: Record<HostStats['period'], HostStats> = {
  '7d': {
    period: '7d', views: 412, viewsDelta: 12, requests: 9, requestsDelta: 2, responseRate: 100, guestRating: 4.9,
    chart: [
      { label: 'Пн', views: 38, requests: 1 },
      { label: 'Вт', views: 51, requests: 1 },
      { label: 'Ср', views: 74, requests: 2 },
      { label: 'Чт', views: 49, requests: 1 },
      { label: 'Пт', views: 63, requests: 1 },
      { label: 'Сб', views: 81, requests: 2 },
      { label: 'Вс', views: 56, requests: 1 },
    ],
  },
  '30d': {
    period: '30d', views: 1730, viewsDelta: 18, requests: 34, requestsDelta: 6, responseRate: 97, guestRating: 4.9,
    chart: [
      { label: '1–7', views: 362, requests: 7 },
      { label: '8–14', views: 455, requests: 9 },
      { label: '15–21', views: 398, requests: 8 },
      { label: '22–28', views: 515, requests: 10 },
    ],
  },
  season: {
    period: 'season', views: 5240, viewsDelta: 23, requests: 101, requestsDelta: 19, responseRate: 96, guestRating: 4.9,
    chart: [
      { label: 'Сен', views: 1410, requests: 27 },
      { label: 'Окт', views: 1650, requests: 31 },
      { label: 'Ноя', views: 1730, requests: 34 },
    ],
  },
  year: {
    period: 'year', views: 18900, viewsDelta: 31, requests: 368, requestsDelta: 74, responseRate: 95, guestRating: 4.9,
    chart: [
      { label: 'I кв.', views: 3900, requests: 71 },
      { label: 'II кв.', views: 5300, requests: 104 },
      { label: 'III кв.', views: 6020, requests: 118 },
      { label: 'IV кв.', views: 3680, requests: 75 },
    ],
  },
};

export const hostPropertyIds = ['morskoy-briz', 'cabana-ana'];

export const hostPerformance = [
  { propertyId: 'morskoy-briz', views: 1040, requests: 21 },
  { propertyId: 'cabana-ana', views: 690, requests: 13 },
];

export const bookingRequests: BookingRequest[] = [
  { id: 'br1', propertyId: 'morskoy-briz', guestName: 'Ольга С.', dates: '20–24 декабря', guests: '2 взрослых, 1 ребёнок', total: 132000, message: 'Здравствуйте! Едем с дочкой 6 лет, можно детскую кроватку?' },
  { id: 'br2', propertyId: 'cabana-ana', guestName: 'Игорь П.', dates: '3–7 января', guests: '2 взрослых', total: 77000, message: 'Отмечаем годовщину, будет ли возможность украсить кабану?' },
];
