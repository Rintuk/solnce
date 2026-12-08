'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useGo } from '@/components/LogoIntro';
import './login-scene.css';

/**
 * Фон входа «Восход над Иссык-Кулем»: рисованные слоями горы, озеро и солнце в стиле логотипа.
 * Время суток — по Бишкеку (утро, день, закат, ночь); солнце поднимается вместе с анимацией логотипа.
 * Слои чуть сдвигаются от мыши или наклона телефона. Проверить любое время: /login?t=dawn|day|sunset|night
 */
export type ScenePhase = 'dawn' | 'day' | 'sunset' | 'night';

const PHASES: ScenePhase[] = ['dawn', 'day', 'sunset', 'night'];

/** Час в Бишкеке (UTC+6, без перехода на летнее время) */
function bishkekHour() {
  const d = new Date();
  return (d.getUTCHours() + 6 + d.getUTCMinutes() / 60) % 24;
}

export function phaseNow(): ScenePhase {
  const t = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('t') : null;
  if (t && (PHASES as string[]).includes(t)) return t as ScenePhase;
  const h = bishkekHour();
  if (h >= 5 && h < 8.5) return 'dawn';
  if (h >= 8.5 && h < 17.5) return 'day';
  if (h >= 17.5 && h < 20.5) return 'sunset';
  return 'night';
}

/** Где солнце (луна) в конце подъёма */
// на телефоне видна только середина сцены (≈ x 520–920) — светила держим там; на широком экране — см. top
const SUN_Y: Record<ScenePhase, number> = { dawn: 430, day: 150, sunset: 415, night: 120 };
const SUN_X: Record<ScenePhase, number> = { dawn: 760, day: 850, sunset: 760, night: 610 };

/** Волна как на логотипе: период 240, длиннее экрана — чтобы сдвиг по кругу был незаметен */
function wave(y: number, amp: number) {
  let d = `M -480 ${y}`;
  for (let x = -480; x < 1920; x += 240) d += ` Q ${x + 60} ${y - amp} ${x + 120} ${y} T ${x + 240} ${y}`;
  return d;
}

// Звёзды — одни и те же при каждом входе
const STARS = Array.from({ length: 70 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1;
  return { x: r(1) * 1440, y: r(2) * 420, s: 0.8 + r(3) * 1.6, d: (r(4) * 4).toFixed(2) };
});

export function LoginScene({ phase }: { phase: ScenePhase }) {
  const id = useId().replace(/:/g, '');
  const go = useGo();
  const root = useRef<HTMLDivElement>(null);
  // Сцена заполняет экран (xMidYMid slice): на широком экране срезается немного неба и озера —
  // считаем видимый верх и не даём солнцу (луне) уйти за край
  const [top, setTop] = useState(0);
  useEffect(() => {
    const calc = () => {
      const k = Math.max(innerWidth / 1440, innerHeight / 900);
      setTop(Math.max(0, (900 - innerHeight / k) / 2));
    };
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, []);
  const sx = SUN_X[phase];
  const sy = Math.round(Math.min(440, Math.max(SUN_Y[phase], top + 120)));
  const night = phase === 'night';

  // Объём: слои сдвигаются от мыши (компьютер) или наклона (телефон, где браузер даёт без запроса)
  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    const set = (x: number, y: number) => {
      tx = Math.max(-1, Math.min(1, x));
      ty = Math.max(-1, Math.min(1, y));
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          el.style.setProperty('--px', tx.toFixed(3));
          el.style.setProperty('--py', ty.toFixed(3));
        });
    };
    const move = (e: PointerEvent) => e.pointerType === 'mouse' && set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    const tilt = (e: DeviceOrientationEvent) => e.gamma != null && e.beta != null && set(e.gamma / 25, (e.beta - 45) / 30);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('deviceorientation', tilt, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('deviceorientation', tilt);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={root} className={`ls ls-${phase} ${go}`} aria-hidden="true">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="ls-sky1" />
            <stop offset="0.62" className="ls-sky2" />
            <stop offset="0.67" className="ls-sky3" />
          </linearGradient>
          <linearGradient id={`${id}lake`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="ls-lake1" />
            <stop offset="1" className="ls-lake2" />
          </linearGradient>
          <radialGradient id={`${id}glow`}>
            <stop offset="0" className="ls-glow" stopOpacity="0.85" />
            <stop offset="1" className="ls-glow" stopOpacity="0" />
          </radialGradient>
          {/* полумесяц: круг минус сдвинутый круг */}
          <mask id={`${id}moon`}>
            <circle cx={sx} cy={sy} r={34} fill="#fff" />
            <circle cx={sx + 15} cy={sy - 9} r={30} fill="#000" />
          </mask>
          <linearGradient id={`${id}far`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="ls-far1" />
            <stop offset="1" className="ls-far2" />
          </linearGradient>
        </defs>

        <rect width="1440" height="900" fill={`url(#${id}sky)`} />

        {night && (
          <g className="ls-stars">
            {STARS.map((s, i) => (
              <circle key={i} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={s.s.toFixed(2)} style={{ animationDelay: `${s.d}s` }} />
            ))}
          </g>
        )}

        {/* солнце или луна поднимается из долины между хребтами */}
        <g className="ls-l1">
          <g className="ls-rise">
            <circle cx={sx} cy={sy} r={night ? 170 : 230} fill={`url(#${id}glow)`} />
            <circle cx={sx} cy={sy} r={night ? 34 : 46} className="ls-sun" mask={night ? `url(#${id}moon)` : undefined} />
          </g>
        </g>

        {/* дальний хребет со снегом */}
        <g className="ls-l2">
          <path
            d="M-60 610 L-60 470 L90 432 L170 455 L262 378 L332 420 L410 350 L482 396 L560 330 L640 386 L700 420 L760 446 L822 424 L884 372 L950 400 L1022 338 L1100 392 L1182 344 L1262 402 L1352 368 L1500 412 L1500 610 Z"
            fill={`url(#${id}far)`}
          />
          <path
            className="ls-snow"
            d="M240 396 L262 378 L286 398 L272 394 L262 402 Z M390 366 L410 350 L432 370 L418 366 L408 374 Z M536 350 L560 330 L586 352 L570 348 L558 358 L548 350 Z M864 388 L884 372 L906 390 L892 386 L882 394 Z M998 358 L1022 338 L1048 360 L1032 356 L1020 366 L1010 358 Z M1160 362 L1182 344 L1206 364 L1192 360 L1182 368 Z"
          />
        </g>

        {/* ближние горы */}
        <g className="ls-l3">
          <path
            className="ls-near"
            d="M-60 610 L-60 520 L110 478 L230 516 L330 468 L450 522 L540 506 L630 548 L700 562 L770 572 L850 556 L930 566 L1010 522 L1100 482 L1200 512 L1300 470 L1500 506 L1500 610 Z"
          />
        </g>

        {/* озеро */}
        <g className="ls-l4">
          <rect x="-80" y="596" width="1600" height="400" fill={`url(#${id}lake)`} />
          <path d="M-80 597 H1520" className="ls-shore" />
          {/* дорожка от солнца */}
          <g className="ls-path">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <rect key={i} x={sx - (70 - i * 6) + ((i * 37) % 23) - 11} y={612 + i * 26} width={(70 - i * 6) * 2} height="5" rx="2.5" style={{ animationDelay: `${i * 0.35}s` }} />
            ))}
          </g>
        </g>

        <g className="ls-l5">
          <path d={wave(690, 9)} className="ls-wave ls-w0" />
          <path d={wave(760, 11)} className="ls-wave ls-w1" />
          <path d={wave(840, 13)} className="ls-wave ls-w2" />
        </g>
      </svg>
    </div>
  );
}

/** Время суток узнаём уже в браузере (страница собрана заранее); до этого фона нет — без мигания утра ночью */
export function useScenePhase() {
  const [phase, setPhase] = useState<ScenePhase | null>(null);
  useEffect(() => {
    setPhase(phaseNow());
    const id = setInterval(() => setPhase(phaseNow()), 5 * 60_000);
    return () => clearInterval(id);
  }, []);
  return phase;
}
