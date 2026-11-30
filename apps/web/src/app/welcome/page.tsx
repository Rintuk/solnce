import { Suspense } from 'react';
import type { Metadata } from 'next';
import { WelcomeScreen } from './WelcomeScreen';

export const metadata: Metadata = { title: 'Добро пожаловать' };

export default function WelcomePage() {
  return (
    <Suspense>
      <WelcomeScreen />
    </Suspense>
  );
}
