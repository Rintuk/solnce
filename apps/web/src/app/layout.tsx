import { BonusNotifier } from '@/components/bonus/BonusNotifier';
import type { Metadata, Viewport } from 'next';
import { Inter, Lora, Noto_Color_Emoji, Outfit } from 'next/font/google';
import { AppProvider } from '@/lib/store';
import { AuthProvider } from '@/lib/auth';
import { PwaSetup } from '@/lib/pwa';
import { BottomNav, Header } from '@/components/Header';
import { SiteFooter } from '@/components/SiteFooter';
import './globals.css';
import { BRAND } from '@/lib/brand';
import { asset } from '@/lib/routes';
import { THEME_BOOT, ThemeWatcher } from '@/lib/theme';
import { PROMO_BOOT } from '@/lib/promoBoot';
import { PageTracker } from '@/components/PageTracker';

const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-inter', display: 'swap' });
/** Шрифт названия Uplace (геометрический, как в логотипе) */
const outfit = Outfit({ subsets: ['latin'], weight: ['700'], variable: '--font-outfit', display: 'swap' });
/** Эмодзи одинаковые на всех устройствах: на старых Windows системный шрифт не знает новых (🥳, 🪅) и рисует квадраты.
 *  Браузер качает только те кусочки шрифта, где есть нужные эмодзи. */
const emoji = Noto_Color_Emoji({ subsets: ['emoji'], weight: '400', variable: '--font-emoji', display: 'swap', preload: false, adjustFontFallback: false });
const lora = Lora({ subsets: ['latin', 'cyrillic'], weight: ['600', '700'], variable: '--font-lora', display: 'swap' });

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
    <html lang="ru" className={`${inter.variable} ${lora.variable} ${outfit.variable} ${emoji.variable}`} suppressHydrationWarning>
      <head>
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
