import type { MetadataRoute } from 'next';
import { BRAND } from '@/lib/brand';
import { BASE_PATH, asset } from '@/lib/routes';

/**
 * Манифест PWA: сайт устанавливается значком на экран телефона.
 * display «minimal-ui» — как в проекте Манзи: в «standalone» Chrome на Android
 * держит уведомление «Нажмите, чтобы скопировать URL этого приложения».
 */
// статический сайт (GitHub Pages): манифест собирается заранее
export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${BASE_PATH}/`,
    name: `${BRAND.name} — аренда жилья`,
    short_name: BRAND.shortName,
    description: 'Сервис аренды жилья для отдыха, жизни и бизнеса: Иссык-Куль, горы и город. Поиск, карта, чат с хозяином, без комиссии.',
    lang: 'ru',
    start_url: `${BASE_PATH}/?source=app`,
    scope: `${BASE_PATH}/`,
    display: 'minimal-ui',
    orientation: 'portrait',
    background_color: '#FAF7F2',
    theme_color: '#FAF7F2',
    categories: ['travel', 'lifestyle'],
    icons: [
      { src: asset('/icons/icon-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: asset('/icons/icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: asset('/icons/icon-maskable-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
