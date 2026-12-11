'use client';

import { useCallback, useEffect, useState } from 'react';

/** Тема оформления: auto — как в настройках телефона/компьютера */
export type ThemeChoice = 'auto' | 'light' | 'dark';
export const THEME_KEY = 'solnce-theme';

export const THEME_OPTIONS: { id: ThemeChoice; label: string; note: string }[] = [
  { id: 'auto', label: 'Авто', note: 'как в настройках устройства' },
  { id: 'light', label: 'Светлая', note: '' },
  { id: 'dark', label: 'Ночная', note: '' },
];

/** Цвет строки состояния браузера под тему */
export const THEME_BAR = { light: '#FAF7F2', dark: '#0D1B1E' } as const;

/**
 * Скрипт в <head>: ставит класс до отрисовки, чтобы не мигала светлая тема.
 * Держать в синхроне с applyTheme ниже.
 */
export const THEME_BOOT = `(function(){try{var c=localStorage.getItem('${THEME_KEY}');var d=c==='dark'||(c!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',d?'${THEME_BAR.dark}':'${THEME_BAR.light}');}catch(e){}})();`;

function readChoice(): ThemeChoice {
  try {
    const c = localStorage.getItem(THEME_KEY);
    return c === 'light' || c === 'dark' ? c : 'auto';
  } catch {
    return 'auto';
  }
}

function applyTheme(choice: ThemeChoice) {
  const dark = choice === 'dark' || (choice === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? THEME_BAR.dark : THEME_BAR.light);
}

/** Выбор темы для переключателя в профиле */
/** Выбор уже прочитан в этом окне — при повторном показе (смена валюты перерисовывает страницу) сразу верный, без прыжка «Авто» → «Светлая» */
let knownChoice: ThemeChoice | null = null;

export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>(() => knownChoice ?? 'auto');
  useEffect(() => {
    knownChoice = readChoice();
    setChoice(knownChoice);
  }, []);
  const set = useCallback((c: ThemeChoice) => {
    try {
      if (c === 'auto') localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, c);
    } catch {}
    knownChoice = c;
    setChoice(c);
    applyTheme(c);
  }, []);
  return { choice, setTheme: set };
}

/** На всех страницах: в режиме «Авто» следуем за сменой темы устройства (вечером телефон сам переключается) */
export function ThemeWatcher() {
  useEffect(() => {
    applyTheme(readChoice());
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme(readChoice());
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return null;
}
