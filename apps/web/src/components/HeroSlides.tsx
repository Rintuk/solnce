'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { asset } from '@/lib/routes';

/**
 * Фон баннера на главной (только компьютер): кадры плавно сменяют друг друга.
 * Фото — Pexels (бесплатная лицензия): Бишкек — Arseniy Kotov, горы — Sergey Guk, Иссык-Куль — Nizar F.
 * Добавить кадр — положить файл в public/hero и дописать строку сюда.
 */
const SLIDES = [
  { src: '/login-bg.jpg', pos: 'object-[50%_60%]' },
  { src: '/hero/hero-city.webp', pos: 'object-[50%_45%]' },
  { src: '/hero/hero-mountains.webp', pos: 'object-[50%_40%]' },
  { src: '/hero/hero-lake.webp', pos: 'object-[50%_55%]' },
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
        <Image
          key={s.src}
          src={asset(s.src)}
          alt=""
          fill
          priority={n === 0}
          loading={n === 0 ? undefined : 'lazy'}
          sizes="(min-width: 1024px) 1440px, 1px"
          className={`object-cover ${s.pos} transition-opacity duration-[1600ms] ease-in-out ${n === i ? 'opacity-100' : 'opacity-0'}`}
        />
      ))}
    </>
  );
}
