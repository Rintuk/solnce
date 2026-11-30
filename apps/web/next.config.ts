import type { NextConfig } from 'next';

/**
 * STATIC_EXPORT=1 — статическая сборка для GitHub Pages (папка out/), как в проекте Makler.
 * Без сервера: работает демо-режим (данные в браузере). Вход через Supabase/Telegram — только на сервере.
 * NEXT_PUBLIC_BASE_PATH — подпапка сайта, например /solnce (адрес rintuk.github.io/solnce).
 */
const isStatic = process.env.STATIC_EXPORT === '1';
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

const nextConfig: NextConfig = {
  transpilePackages: ['@solnce/api-client', '@solnce/design-tokens', '@solnce/types'],
  // отдельная папка сборки (например, для проверки с базой рядом с обычной сборкой)
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  ...(isStatic
    ? {
        output: 'export' as const,
        trailingSlash: true,
        basePath,
        assetPrefix: basePath || undefined,
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
