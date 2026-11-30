'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { getConversation, getProperty } from '@solnce/api-client';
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
  return <Messenger activeId={c && getConversation(c) ? c : null} fromPropertyId={from && getProperty(from) ? from : null} />;
}
