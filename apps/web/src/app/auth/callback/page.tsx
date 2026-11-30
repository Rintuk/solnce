'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Kapi } from '@/components/kapi/Kapi';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import { safeNext } from '@/lib/supabase/config';

/**
 * Возврат после входа через Google. Supabase присылает одноразовый code — меняем его на сессию
 * прямо в браузере (сайт статический, сервера нет) и ведём дальше: новичка — на «Добро пожаловать».
 */
export default function AuthCallbackPage() {
  return (
    <Suspense>
      <Callback />
    </Suspense>
  );
}

function Callback() {
  const params = useSearchParams();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const next = safeNext(params.get('next'));
    const sb = getSupabaseBrowser();
    const fail = (msg: string) => router.replace(`/login?error=${encodeURIComponent(msg)}&next=${encodeURIComponent(next)}`);
    if (!sb) return fail('Вход ещё не настроен');
    if (params.get('error_description')) return fail('Вход отменён или не удался');
    const code = params.get('code');
    void (async () => {
      // клиент может уже обменять code сам — тогда просто берём сессию
      let { data } = await sb.auth.getSession();
      if (!data.session && code) {
        const r = await sb.auth.exchangeCodeForSession(code);
        if (r.error) return setError('Не удалось войти. Попробуйте ещё раз');
        data = { session: r.data.session };
      }
      const user = data.session?.user;
      if (!user) return fail('Нет кода входа');
      const { data: profile } = await sb.from('profiles').select('onboarded, role').eq('id', user.id).maybeSingle();
      const home = next === '/' && profile?.role === 'host' ? '/host' : next === '/' && profile?.role === 'admin' ? '/admin' : next;
      // перезагрузка страницы — чтобы весь сайт подхватил новую сессию
      window.location.replace(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${profile?.onboarded ? home : `/welcome?next=${encodeURIComponent(next)}`}`);
    })();
  }, [params, router]);

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 text-center">
      <Kapi pose="happy" height={140} />
      <p className="mt-4 font-semibold">{error ?? 'Входим…'}</p>
      {error && (
        <a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/login`} className="btn-3d mt-6 flex h-12 items-center rounded-btn bg-coral px-6 font-semibold text-white">
          Попробовать снова
        </a>
      )}
    </div>
  );
}
