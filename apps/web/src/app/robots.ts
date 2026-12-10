import type { MetadataRoute } from 'next';
import { BRAND } from '@/lib/brand';

export const dynamic = 'force-static';

/** Поисковикам: всё открыто, кроме кабинетов, админки и служебных страниц */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/host', '/profile', '/messages', '/trips', '/favorites', '/notifications', '/bonus', '/coupons', '/c', '/auth', '/welcome', '/booking', '/gift-boxes'] }],
    sitemap: `${BRAND.siteUrl}/sitemap.xml`,
    host: BRAND.siteUrl,
  };
}
