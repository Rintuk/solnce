import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseConfigured } from '@/lib/supabase/config';

/** Обновляет сессию Supabase в cookie на каждом запросе страницы */
export async function middleware(request: NextRequest) {
  if (!supabaseConfigured) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // Важно: getUser проверяет токен на сервере Supabase и продлевает его
  await supabase.auth.getUser();
  return response;
}

export const config = {
  // всё, кроме статики, картинок, иконок, манифеста и service worker
  matcher: ['/((?!_next/static|_next/image|icons/|sw\\.js|manifest\\.webmanifest|login-bg\\.jpg|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)'],
};
