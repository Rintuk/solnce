'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { BRAND } from '@/lib/brand';
import { asset } from '@/lib/routes';

/**
 * Позы Капи (вырезаны из концепт-листов, public/kapi/*.webp).
 * Размеры — реальные размеры файлов, чтобы картинка не «прыгала» при загрузке.
 */
const POSES = {
  welcome: [299, 398], // машет лапой, шляпа и шарф
  phone: [521, 440], // показывает телефон с чатом
  pointing: [463, 496], // показывает дорогу
  running: [515, 483], // спешит на помощь
  deal: [393, 481], // большой палец вверх
  search: [409, 355], // лупа и карта — ищет жильё
  host: [362, 328], // очки и отчёт — для хозяина
  success: [356, 300], // ключ и конфетти
  hooray: [399, 465], // прыгает от радости
  empty: [401, 326], // растерян — ошибка, пусто
  beach: [400, 339], // пляж, шезлонг
  mountains: [405, 560], // горы, походный
  ski: [392, 560], // горы зимой, лыжи
  city: [383, 560], // город, кофе и телефон
  'chat-coffee': [275, 350],
  map: [416, 335],
  found: [400, 332],
  verify: [401, 340],
  waitlist: [320, 375],
  discount: [352, 318],
  office: [387, 485],
  // спорт и активный отдых
  'sport-yoga': [520, 475],
  'sport-surf': [529, 484],
  'sport-tennis': [514, 435],
  'sport-volleyball': [527, 522],
  'sport-bike': [521, 518],
  'sport-run': [521, 497],
  'sport-football': [534, 462],
  'sport-diving': [533, 503],
  'sport-sup': [533, 502],
  // водный, горный и дачный отдых
  boat: [494, 425],
  jetski: [508, 430],
  catamaran: [496, 432],
  'ski-slope': [493, 446],
  snowboard: [499, 435],
  'hike-rest': [505, 449],
  bbq: [504, 463],
  mushrooms: [505, 453],
  hammock: [506, 458],
  // универсальные эмоции отдыха (happy — Капи по умолчанию)
  happy: [389, 441],
  cafe: [484, 442],
  excursion: [481, 426],
  spa: [505, 333],
  evening: [506, 475],
  family: [399, 411],
  discovery: [354, 433],
  party: [400, 447],
  'perfect-day': [486, 424],
} as const;

export type KapiPose = keyof typeof POSES;

/** Все позы — для выбора Капи-значка у своих удобств, правил и занятий хозяина */
export const KAPI_POSES = Object.keys(POSES) as KapiPose[];

/** Проверка, что строка — известная поза (значок из данных) */
export function isKapiPose(v: string | undefined): v is KapiPose {
  return !!v && v in POSES;
}

export function Kapi({ pose, height = 200, className = '', priority = false }: { pose: KapiPose; height?: number; className?: string; priority?: boolean }) {
  // неизвестная поза (например, из данных) — показываем довольного Капи
  const safe: KapiPose = pose in POSES ? pose : 'happy';
  const [w, h] = POSES[safe];
  // Если картинка не загрузилась (обрыв связи, перезапуск сервера) — пробуем ещё раз,
  // а пока не показываем значок «сломанной картинки»
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setAttempt(0);
    setFailed(false);
  }, [safe]);
  useEffect(() => {
    if (!failed || attempt >= 3) return;
    const t = setTimeout(() => {
      setAttempt((a) => a + 1);
      setFailed(false);
    }, 1500 * (attempt + 1));
    return () => clearTimeout(t);
  }, [failed, attempt]);
  return (
    <Image
      key={`${safe}-${attempt}`}
      onError={() => setFailed(true)}
      style={failed ? { visibility: 'hidden' } : undefined}
      src={asset(`/kapi/${safe}.webp${attempt ? `?r=${attempt}` : ''}`)}
      alt={BRAND.assistant}
      width={Math.round((w / h) * height)}
      height={height}
      priority={priority}
      unoptimized
      className={`select-none drop-shadow-[0_8px_16px_rgba(10,47,53,0.18)] ${className}`}
      draggable={false}
    />
  );
}

/**
 * Капи по умолчанию — «Отличный отдых!» (палец вверх и звёздочки) из листа универсальных эмоций.
 * Правило проекта: для новой ситуации без своей позы показываем его.
 */
export const DEFAULT_POSE: KapiPose = 'happy';

/** Какой Капи показывает занятие (развлечения у объекта, выбор при бронировании) */
const EXPERIENCE_POSE: Partial<Record<string, KapiPose>> = {
  surf_lessons: 'sport-surf',
  snorkeling: 'sport-diving',
  sup_rental: 'sport-sup',
  bike_tour: 'sport-bike',
  yoga_sunrise: 'sport-yoga',
  tennis: 'sport-tennis',
  beach_volleyball: 'sport-volleyball',
  beach_football: 'sport-football',
  morning_run: 'sport-run',
  massage: 'spa',
  hot_springs: 'spa',
  yacht_trip: 'boat',
  jetski: 'jetski',
  catamaran: 'catamaran',
  bbq: 'bbq',
  excursion: 'excursion',
  kids_club: 'family',
  ski_rental: 'ski-slope',
  gorge_hike: 'hike-rest',
};

/** Поза для занятия; неизвестное занятие — довольный Капи */
export function experiencePose(id: string): KapiPose {
  return EXPERIENCE_POSE[id] ?? DEFAULT_POSE;
}

/** Зимой (декабрь–март) в горах Капи на лыжах, в остальное время — в походе */
export function mountainPose(date = new Date()): KapiPose {
  const m = date.getMonth();
  return m === 11 || m <= 2 ? 'ski' : 'mountains';
}
