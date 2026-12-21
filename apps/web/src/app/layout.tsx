import { BonusNotifier } from '@/components/bonus/BonusNotifier';
import type { Metadata, Viewport } from 'next';
import { AppProvider } from '@/lib/store';
import { AuthProvider } from '@/lib/auth';
import { PwaSetup } from '@/lib/pwa';
import { BottomNav, Header } from '@/components/Header';
import { SiteFooter } from '@/components/SiteFooter';
import './fonts/fonts.css';
import './globals.css';
import { BRAND } from '@/lib/brand';
import { asset } from '@/lib/routes';
import { THEME_BOOT, ThemeWatcher } from '@/lib/theme';
import { PROMO_BOOT } from '@/lib/promoBoot';
import { PageTracker } from '@/components/PageTracker';

/** Шрифты первого экрана — качаем сразу, чтобы текст не менял вид после загрузки. Остальные кусочки браузер берёт по надобности.
 *  Файлы — в app/fonts (Outfit — название Uplace, Noto Color Emoji — одинаковые эмодзи на всех устройствах). */
const PRELOAD_FONTS = [
  new URL('./fonts/inter-latin.woff2', import.meta.url),
  new URL('./fonts/inter-cyrillic.woff2', import.meta.url),
  new URL('./fonts/lora-latin.woff2', import.meta.url),
  new URL('./fonts/lora-cyrillic.woff2', import.meta.url),
  new URL('./fonts/outfit-latin.woff2', import.meta.url),
].map(String);

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.siteUrl),
  alternates: { canonical: './' },
  openGraph: {
    type: 'website',
    locale: 'ru_RU',
    siteName: BRAND.name,
    title: `${BRAND.name} — ${BRAND.tagline}`,
    description: BRAND.description,
    images: [{ url: '/og.jpg', width: 1200, height: 630, alt: `${BRAND.name} — ${BRAND.tagline}` }],
  },
  twitter: { card: 'summary_large_image' },
  title: { default: `${BRAND.name} — аренда жилья`, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  icons: { icon: [{ url: asset('/favicon.svg'), type: 'image/svg+xml' }, { url: asset('/icons/favicon-64.png'), sizes: '64x64' }], apple: asset('/icons/apple-touch-icon.png') },
  // Установка на экран iPhone: название под значком и полноэкранный режим
  appleWebApp: { capable: true, title: BRAND.shortName, statusBarStyle: 'default' },
  // Next выводит только новый тег; старый нужен iPhone до iOS 16.4
  other: { 'mobile-web-app-capable': 'yes', 'apple-mobile-web-app-capable': 'yes' },
};

export const viewport: Viewport = {
  themeColor: '#FAF7F2',
  width: 'device-width',
  initialScale: 1,
  // страницу не растягиваем пальцами (решение владельца); карта масштабируется сама
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        {PRELOAD_FONTS.map((href) => (
          <link key={href} rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href={href} />
        ))}
        {/* ночная тема — до отрисовки, без мигания */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        {/* новый гость впервые на главной — сразу промо к открытию (один раз) */}
        <script dangerouslySetInnerHTML={{ __html: PROMO_BOOT }} />
        {/* iPhone в Safari не слушает userScalable — гасим жест масштабирования страницы */}
        <script dangerouslySetInnerHTML={{ __html: "document.addEventListener('gesturestart',function(e){e.preventDefault()},{passive:false})" }} />
      </head>
      <body className="min-h-screen antialiased">
        <AuthProvider>
          <AppProvider>
            <PwaSetup />
            <ThemeWatcher />
            <PageTracker />
            <Header />
            <main className="pb-24 md:pb-0">{children}</main>
            <SiteFooter />
            <BottomNav />
            <BonusNotifier />
          </AppProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
