'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { SearchExplorer } from '@/components/SearchExplorer';
import { useAuth } from '@/lib/auth';

/** Главная: без входа сразу показываем страницу входа, после входа — поиск */
export default function HomePage() {
  const { signedIn, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && !signedIn) router.replace('/login');
  }, [loading, signedIn, router]);
  if (loading || !signedIn) return <div className="min-h-[100dvh] bg-cream" aria-busy="true" />;
  return <SearchExplorer />;
}
