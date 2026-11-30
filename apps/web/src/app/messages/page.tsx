'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { getProperty } from '@solnce/api-client';
import { Messenger } from '@/components/Messenger';

/** Сообщения: список; ?c=… — открытый чат, ?from=… — объявление, откуда пришли */
export default function MessagesPage() {
  return (
    <Suspense fallback={<Messenger activeId={null} />}>
      <Chat />
    </Suspense>
  );
}

function Chat() {
  const sp = useSearchParams();
  const c = sp.get('c');
  const from = sp.get('from');
  // доступ к диалогу проверяет Messenger: только гость диалога или хозяин объявления
  return <Messenger activeId={c && c.length <= 140 ? c : null} fromPropertyId={from && getProperty(from) ? from : null} />;
}
