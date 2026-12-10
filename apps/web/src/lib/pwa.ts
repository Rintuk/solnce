'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { asset } from '@/lib/routes';

/**
 * Установка сайта значком на экран телефона (PWA), по образцу проекта Манзи.
 * Chrome присылает событие beforeinstallprompt один раз — храним его для кнопки «Установить».
 */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let installPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e as InstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    emit();
  });
}

export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: minimal-ui)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

export const isIos = () =>
  typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export const useInstallPrompt = () =>
  useSyncExternalStore(
    subscribe,
    () => installPrompt,
    () => null,
  );

/** Показывает системное окно установки (Android, Chrome на компьютере). true — пользователь согласился */
export const promptInstall = async (): Promise<boolean> => {
  if (!installPrompt) return false;
  const e = installPrompt;
  installPrompt = null; // окно можно показать только один раз
  emit();
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === 'accepted';
};

const SW_VERSION = 11; // = VERSION в public/sw.js

/** Регистрирует service worker (только в production-сборке) */
export function usePwaSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register(asset(`/sw.js?v=${SW_VERSION}`), { scope: asset('/') }).catch((err) => console.warn('Service worker:', err?.message));
  }, []);
}

export function PwaSetup() {
  usePwaSetup();
  return null;
}
