'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { PropertyView } from './PropertyView';

/** Объявление: /property?id=… */
export default function PropertyPage() {
  return (
    <Suspense fallback={<p className="py-24 text-center text-muted">Загружаем…</p>}>
      <ById />
    </Suspense>
  );
}

function ById() {
  const id = useSearchParams().get('id') ?? '';
  // id — только безопасные символы; иначе PropertyView покажет «не найдено»
  return <PropertyView key={id} id={/^[a-z0-9-]{2,64}$/.test(id) ? id : 'not-found'} />;
}
