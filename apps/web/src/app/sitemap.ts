import type { MetadataRoute } from 'next';
import { BRAND } from '@/lib/brand';

export const dynamic = 'force-static';

/** Карта сайта: открытые страницы. Объявления добавим, когда появятся настоящие (по ссылкам /property?id=…) */
const PAGES: [string, number][] = [
  ['/', 1],
  ['/business/', 0.7],
  ['/business/banner/', 0.5],
  ['/business/sponsor/', 0.5],
  ['/business/coupons/', 0.5],
  ['/business/resorts/', 0.5],
  ['/terms/', 0.2],
  ['/privacy/', 0.2],
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(([path, priority]) => ({ url: `${BRAND.siteUrl}${path}`, changeFrequency: 'weekly', priority }));
}
