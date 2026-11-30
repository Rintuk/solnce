import { NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase/server';
import { safeNext, supabaseConfigured } from '@/lib/supabase/config';

/**
 * Возврат после входа через Google: Supabase присылает одноразовый code,
 * меняем его на сессию (cookie) и ведём дальше — на «Добро пожаловать», если регистрация не завершена.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const next = safeNext(url.searchParams.get('next'));
  const fail = (msg: string) => NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(msg)}&next=${encodeURIComponent(next)}`, url.origin));

  if (!supabaseConfigured) return fail('Вход ещё не настроен');
  const providerError = url.searchParams.get('error_description');
  if (providerError) return fail('Вход отменён или не удался');
  if (!code) return fail('Нет кода входа');

  const supabase = await getSupabaseServer();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return fail('Не удалось войти. Попробуйте ещё раз');

  const { data: profile } = await supabase.from('profiles').select('onboarded, role').eq('id', data.user.id).maybeSingle();
  // хозяина с главной ведём в его панель
  const target = profile?.onboarded ? (next === '/' && profile.role === 'host' ? '/host' : next === '/' && profile.role === 'admin' ? '/admin' : next) : `/welcome?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(new URL(target, url.origin));
}
