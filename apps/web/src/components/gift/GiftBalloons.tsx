'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Kapi } from '@/components/kapi/Kapi';

/**
 * «Подарок на шариках»: коробка на пяти воздушных шарах летает по экрану, пока её не нажмут.
 * Нажатие: шарики лопаются, коробка опускается в центр, открывается с конфетти, затем карточка подарка.
 * Сейчас — только визуальная проверка (?gift=test), ничего не начисляет.
 */

const BALLOONS = [
  { cx: 38, cy: 92, c: '#FF6B4A', d: 3.4, a: 5 },
  { cx: 74, cy: 54, c: '#2EC4B6', d: 4.1, a: -4 },
  { cx: 118, cy: 44, c: '#F2B544', d: 3.7, a: 4 },
  { cx: 160, cy: 84, c: '#00A896', d: 4.4, a: -5 },
  { cx: 100, cy: 112, c: '#E9502E', d: 3.9, a: 3 },
];
const BOW = { x: 100, y: 226 };
const CONFETTI_COLORS = ['#FF6B4A', '#00A896', '#2EC4B6', '#F2B544', '#E9502E', '#FFFFFF'];

type Phase = 'fly' | 'pop' | 'land' | 'open' | 'card' | 'gone';

export function GiftBalloons({ amount = '+100 баллов', message = 'Это тестовый подарок — ничего не начислено. Просто посмотри, как он выглядит.', onClose }: { amount?: string; message?: string; onClose?: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<Phase>('fly');
  const [size, setSize] = useState({ w: 150, h: 255 });
  const [landAt, setLandAt] = useState<{ x: number; y: number } | null>(null);
  const reduced = useMemo(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, []);

  // размер подарка — по ширине экрана
  useEffect(() => {
    const s = window.innerWidth < 640 ? { w: 118, h: 200 } : { w: 150, h: 255 };
    setSize(s);
  }, []);

  // полёт: плавная «ветреная» траектория (сумма синусов), сначала выплывает снизу
  useEffect(() => {
    if (phase !== 'fly') return;
    const el = ref.current;
    if (!el) return;
    if (reduced) {
      el.style.transform = `translate(${window.innerWidth - size.w - 24}px, ${window.innerHeight - size.h - 110}px)`;
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const seed = Math.random() * 10;
    let px = 0;
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      const W = window.innerWidth;
      const H = window.innerHeight;
      const ax = Math.max(0, (W - size.w) / 2 - 12);
      const ay = Math.max(0, (H - size.h) / 2 - 70);
      const cx = (W - size.w) / 2;
      const cy = (H - size.h) / 2 + 10;
      let x = cx + ax * (0.62 * Math.sin(0.21 * t + seed) + 0.38 * Math.sin(0.37 * t + seed * 2));
      let y = cy + ay * (0.6 * Math.sin(0.17 * t + seed * 3) + 0.4 * Math.sin(0.29 * t + seed));
      // выплывает снизу за первые 3 секунды
      const k = Math.min(1, t / 3);
      const ease = 1 - Math.pow(1 - k, 3);
      y = (H + 20) * (1 - ease) + y * ease;
      x = cx * (1 - ease) + x * ease;
      const tilt = Math.max(-9, Math.min(9, (x - px) * 1.6));
      px = x;
      el.style.transform = `translate(${x}px, ${y}px) rotate(${tilt}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, size, reduced]);

  const open = useCallback(() => {
    if (phase !== 'fly') return;
    const el = ref.current;
    if (el) {
      const r = el.getBoundingClientRect();
      // остаётся на месте без наклона — шарики лопаются
      el.style.transform = `translate(${r.left}px, ${r.top}px)`;
    }
    setPhase('pop');
    window.setTimeout(() => {
      setLandAt({ x: (window.innerWidth - size.w) / 2, y: window.innerHeight / 2 - size.h * 0.62 });
      setPhase('land');
    }, reduced ? 0 : 800);
    window.setTimeout(() => setPhase('open'), reduced ? 50 : 1500);
    window.setTimeout(() => setPhase('card'), reduced ? 100 : 2300);
  }, [phase, size, reduced]);

  // коробка опускается в центр
  useEffect(() => {
    if (phase === 'land' && landAt && ref.current) {
      ref.current.style.transition = 'transform 650ms cubic-bezier(.2,.8,.25,1)';
      ref.current.style.transform = `translate(${landAt.x}px, ${landAt.y}px) scale(1.25)`;
    }
  }, [phase, landAt]);

  const close = () => {
    setPhase('gone');
    onClose?.();
  };

  if (phase === 'gone') return null;
  const popped = phase !== 'fly';

  return (
    <div className="pointer-events-none fixed inset-0 z-[80]" aria-live="polite">
      {phase !== 'card' && (
        <button
          ref={ref}
          type="button"
          onClick={open}
          aria-label="Тебе подарок! Нажми, чтобы открыть"
          className="gift-root pointer-events-auto absolute left-0 top-0 cursor-pointer outline-none focus-visible:ring-4 focus-visible:ring-teal/50"
          style={{ width: size.w, height: size.h, transform: `translate(${-500}px, ${-500}px)` }}
        >
          <svg viewBox="0 0 200 340" width={size.w} height={size.h} className="overflow-visible drop-shadow-[0_10px_18px_rgba(10,47,53,0.22)]">
            <defs>
              {BALLOONS.map((b, i) => (
                <radialGradient key={i} id={`gb-${i}`} cx="35%" cy="30%" r="75%">
                  <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
                  <stop offset="0.18" stopColor={b.c} stopOpacity="0.95" />
                  <stop offset="1" stopColor={b.c} />
                </radialGradient>
              ))}
              <linearGradient id="gb-box" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#EBD39A" />
                <stop offset="1" stopColor="#CFAE68" />
              </linearGradient>
              <linearGradient id="gb-lid" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#F3DFAE" />
                <stop offset="1" stopColor="#DCBF7E" />
              </linearGradient>
              <linearGradient id="gb-ribbon" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#E9502E" />
                <stop offset="0.5" stopColor="#FF7A5C" />
                <stop offset="1" stopColor="#E9502E" />
              </linearGradient>
            </defs>

            {/* шарики на ниточках — каждый качается вокруг банта */}
            {BALLOONS.map((b, i) => (
              <g
                key={i}
                className={popped ? 'gift-pop' : 'gift-sway'}
                style={{ ['--d' as string]: `${b.d}s`, ['--a' as string]: `${b.a}deg`, ['--delay' as string]: `${i * 110}ms`, transformOrigin: `${BOW.x}px ${BOW.y}px` }}
              >
                <path d={`M${b.cx} ${b.cy + 36} C ${b.cx + (BOW.x - b.cx) * 0.2 + 8} ${b.cy + 90}, ${BOW.x + (b.cx - BOW.x) * 0.3 - 6} ${BOW.y - 70}, ${BOW.x} ${BOW.y}`} fill="none" stroke="#5C7276" strokeWidth="1.4" strokeLinecap="round" />
                <path d={`M${b.cx - 4} ${b.cy + 37} L${b.cx + 4} ${b.cy + 37} L${b.cx} ${b.cy + 31} Z`} fill={b.c} />
                <ellipse cx={b.cx} cy={b.cy} rx="26" ry="32" fill={`url(#gb-${i})`} />
                <ellipse cx={b.cx - 9} cy={b.cy - 13} rx="5" ry="9" fill="#fff" opacity="0.55" transform={`rotate(-25 ${b.cx - 9} ${b.cy - 13})`} />
                {popped && (
                  <g className="gift-burst" style={{ ['--delay' as string]: `${i * 110}ms` }}>
                    {[0, 60, 120, 180, 240, 300].map((deg) => (
                      <line key={deg} x1={b.cx} y1={b.cy} x2={b.cx + 34 * Math.cos((deg * Math.PI) / 180)} y2={b.cy + 34 * Math.sin((deg * Math.PI) / 180)} stroke={b.c} strokeWidth="4" strokeLinecap="round" />
                    ))}
                  </g>
                )}
              </g>
            ))}

            {/* коробка */}
            <g className={phase === 'open' ? 'gift-shake' : ''} style={{ transformOrigin: '100px 300px' }}>
              <rect x="46" y="250" width="108" height="82" rx="8" fill="url(#gb-box)" stroke="#7A5A22" strokeOpacity="0.45" strokeWidth="1.5" />
              <rect x="91" y="250" width="18" height="82" fill="url(#gb-ribbon)" />
              <rect x="46" y="282" width="108" height="14" fill="url(#gb-ribbon)" opacity="0.92" />
              <g className={phase === 'open' ? 'gift-lid' : ''} style={{ transformOrigin: '100px 240px' }}>
                <rect x="39" y="232" width="122" height="24" rx="6" fill="url(#gb-lid)" stroke="#7A5A22" strokeOpacity="0.45" strokeWidth="1.5" />
                <rect x="39" y="252" width="122" height="4" fill="#7A5A22" opacity="0.18" />
                <rect x="91" y="232" width="18" height="24" fill="url(#gb-ribbon)" />
                {/* бант */}
                <path d="M100 230 C 80 206, 62 214, 70 228 C 74 236, 90 234, 100 230 Z" fill="#FF6B4A" stroke="#C2410C" strokeWidth="1.5" />
                <path d="M100 230 C 120 206, 138 214, 130 228 C 126 236, 110 234, 100 230 Z" fill="#FF6B4A" stroke="#C2410C" strokeWidth="1.5" />
                <path d="M96 232 L88 250 M104 232 L112 250" stroke="#E9502E" strokeWidth="5" strokeLinecap="round" />
                <circle cx="100" cy="230" r="7" fill="#E9502E" />
              </g>
            </g>
          </svg>
          {phase === 'open' && <Confetti />}
        </button>
      )}

      {phase === 'card' && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Подарок от Uplace">
          <Confetti center />
          <div className="gift-card relative w-full max-w-sm overflow-hidden rounded-[28px] bg-white px-6 pb-6 pt-4 text-center shadow-[0_24px_60px_rgba(10,47,53,0.3)]">
            <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-coral-soft to-transparent" />
            <div className="relative">
              <Kapi pose="hooray" height={150} className="mx-auto h-[150px] w-auto" />
              <p className="mt-1 text-xs font-bold tracking-[0.18em] text-teal-text">ПОДАРОК ОТ UPLACE</p>
              <p className="mt-2 font-brand text-[44px] font-bold leading-none text-coral">{amount}</p>
              <p className="mx-auto mt-3 max-w-[18rem] text-sm text-ink/80">{message}</p>
              <button type="button" onClick={close} className="btn-3d mt-5 flex h-12 w-full items-center justify-center rounded-btn bg-coral font-semibold text-white">
                Забрать
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Залп конфетти: из коробки или из центра экрана */
function Confetti({ center = false }: { center?: boolean }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: center ? 90 : 60 }, (_, i) => {
        const ang = (center ? Math.random() * 360 : -90 + (Math.random() - 0.5) * 140) * (Math.PI / 180);
        const dist = (center ? 180 : 140) + Math.random() * (center ? 260 : 180);
        return {
          i,
          c: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          dx: Math.cos(ang) * dist,
          dy: Math.sin(ang) * dist,
          r: Math.round(Math.random() * 720 - 360),
          w: 6 + Math.random() * 6,
          round: Math.random() < 0.3,
          delay: Math.random() * 120,
        };
      }),
    [center],
  );
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute ${center ? 'left-1/2 top-1/2' : 'left-1/2 top-[70%]'}`}>
      {pieces.map((p) => (
        <span
          key={p.i}
          className="gift-confetti absolute block"
          style={{
            width: p.w,
            height: p.round ? p.w : p.w * 0.45,
            background: p.c,
            borderRadius: p.round ? 999 : 2,
            boxShadow: p.c === '#FFFFFF' ? '0 0 0 1px rgba(10,47,53,0.12)' : undefined,
            ['--dx' as string]: `${p.dx}px`,
            ['--dy' as string]: `${p.dy}px`,
            ['--r' as string]: `${p.r}deg`,
            animationDelay: `${p.delay}ms`,
          }}
        />
      ))}
    </span>
  );
}
