import { Suspense } from 'react';
import type { Metadata } from 'next';
import { LoginScreen } from './LoginScreen';

export const metadata: Metadata = { title: 'Вход и регистрация' };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginScreen />
    </Suspense>
  );
}
