'use client';

/* eslint-disable @next/next/no-img-element -- свой srcset: на телефоне лёгкие копии кадров */
import { useEffect, useState } from 'react';
import { asset } from '@/lib/routes';

/**
 * Фон баннера на главной: кадры плавно сменяют друг друга.
 * На телефоне грузятся лёгкие копии (public/hero/m-*.webp, ~900 px), на компьютере — большие.
 * Фото — Pexels (бесплатная лицензия): Бишкек — Arseniy Kotov, горы — Sergey Guk, Иссык-Куль — Nizar F.
 * Добавить кадр — положить два файла (большой и m-) в public/hero и дописать строку сюда.
 */
const SLIDES = [
  { big: '/login-bg.jpg', small: '/hero/m-water.webp', pos: 'object-[50%_60%]' },
  { big: '/hero/hero-city.webp', small: '/hero/m-city.webp', pos: 'object-[50%_45%]' },
  { big: '/hero/hero-mountains.webp', small: '/hero/m-mountains.webp', pos: 'object-[50%_40%]' },
  { big: '/hero/hero-lake.webp', small: '/hero/m-lake.webp', pos: 'object-[50%_55%]' },
];

const EVERY_MS = 6500;

export function HeroSlides() {
  const [i, setI] = useState(0);

  useEffect(() => {
    // кто просит меньше движения — оставляем первый кадр
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      if (!document.hidden) setI((n) => (n + 1) % SLIDES.length);
    }, EVERY_MS);
    return () => clearInterval(t);
  }, []);

  return (
    <>
      {SLIDES.map((s, n) => (
        <img
          key={s.big}
          src={asset(s.small)}
          srcSet={`${asset(s.small)} 900w, ${asset(s.big)} 1920w`}
          sizes="(min-width: 1024px) 1440px, 100vw"
          alt=""
          decoding="async"
          loading={n === 0 ? 'eager' : 'lazy'}
          fetchPriority={n === 0 ? 'high' : 'low'}
          className={`absolute inset-0 h-full w-full object-cover ${s.pos} transition-opacity duration-[1600ms] ease-in-out ${n === i ? 'opacity-100' : 'opacity-0'}`}
        />
      ))}
    </>
  );
}
