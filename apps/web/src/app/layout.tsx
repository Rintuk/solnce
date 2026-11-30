import type { Metadata, Viewport } from 'next';
import { Inter, Lora } from 'next/font/google';
import { AppProvider } from '@/lib/store';
import { AuthProvider } from '@/lib/auth';
import { PwaSetup } from '@/lib/pwa';
import { BottomNav, Header } from '@/components/Header';
import './globals.css';
import { BRAND } from '@/lib/brand';
import { asset } from '@/lib/routes';

const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-inter', display: 'swap' });
const lora = Lora({ subsets: ['latin', 'cyrillic'], weight: ['600', '700'], variable: '--font-lora', display: 'swap' });

export const metadata: Metadata = {
  title: { default: `${BRAND.name} — аренда жилья`, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  icons: { icon: asset('/icons/favicon-64.png'), apple: asset('/icons/apple-touch-icon.png') },
  // Установка на экран iPhone: название под значком и полноэкранный режим
  appleWebApp: { capable: true, title: BRAND.shortName, statusBarStyle: 'default' },
  // Next выводит только новый тег; старый нужен iPhone до iOS 16.4
  other: { 'mobile-web-app-capable': 'yes', 'apple-mobile-web-app-capable': 'yes' },
};

export const viewport: Viewport = {
  themeColor: '#FAF7F2',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" className={`${inter.variable} ${lora.variable}`}>
      <body className="min-h-screen antialiased">
        <AuthProvider>
          <AppProvider>
            <PwaSetup />
            <Header />
            <main className="pb-32 md:pb-0">{children}</main>
            <BottomNav />
          </AppProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
