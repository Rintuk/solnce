'use client';

import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FRAME_KITS, type FrameKit } from '@/lib/frameKits';
import type { FrameId } from '@/lib/frames';

/**
 * Рамка объявления, «слепленная» из элементов (снежинки, морские звёзды, вершины…):
 * два слоя внахлёст по периметру, неровный живой край, контур и мягкая тень для объёма.
 * Элементы раскладываются под любой размер карточки (меряем ResizeObserver). Наборы — lib/frameKits.
 */

const RADIUS = 30; // скругление внешнего края
const BAND = 16; // ширина полосы рамки (отступ до карточки)

/** Повторяемый «случай»: у одной карточки элементы не прыгают между отрисовками */
function rand(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Точка на средней линии полосы (скруглённый прямоугольник) по длине пути s и угол нормали наружу */
function along(w: number, h: number, s: number): [number, number, number] {
  const c = BAND / 2;
  const r = RADIUS - c;
  const a = w - 2 * c - 2 * r;
  const b = h - 2 * c - 2 * r;
  const q = (Math.PI * r) / 2;
  const arc = (cx: number, cy: number, ang: number): [number, number, number] => [cx + r * Math.cos(ang), cy + r * Math.sin(ang), ang];
  const segs: [number, (t: number) => [number, number, number]][] = [
    [a, (t) => [c + r + t, c, -Math.PI / 2]],
    [q, (t) => arc(w - c - r, c + r, -Math.PI / 2 + t / r)],
    [b, (t) => [w - c, c + r + t, 0]],
    [q, (t) => arc(w - c - r, h - c - r, t / r)],
    [a, (t) => [w - c - r - t, h - c, Math.PI / 2]],
    [q, (t) => arc(c + r, h - c - r, Math.PI / 2 + t / r)],
    [b, (t) => [c, h - c - r - t, Math.PI]],
    [q, (t) => arc(c + r, c + r, Math.PI + t / r)],
  ];
  for (const [len, f] of segs) {
    if (s <= len) return f(s);
    s -= len;
  }
  return segs[0][1](0);
}

type Piece = { x: number; y: number; scale: number; rot: number; item: number };

function layout(kit: FrameKit, w: number, h: number, seed: number): Piece[][] {
  const c = BAND / 2;
  const r = RADIUS - c;
  const L = 2 * (w - 2 * c - 2 * r) + 2 * (h - 2 * c - 2 * r) + 2 * Math.PI * r;
  const next = rand(Math.round(w) * 7919 + Math.round(h) * 31 + seed);
  return kit.layers.map((ly) => {
    const n = Math.max(8, Math.round(L / ly.step));
    const out: Piece[] = [];
    for (let i = 0; i < n; i++) {
      const [x, y, nAng] = along(w, h, ((i + next() * 0.6) * L) / n);
      const off = ly.off[0] + next() * (ly.off[1] - ly.off[0]);
      const size = ly.size[0] + next() * (ly.size[1] - ly.size[0]);
      // 'out': верх элемента (−y) — по нормали наружу, с лёгким покачиванием
      const rot = ly.orient === 'out' ? (nAng * 180) / Math.PI + 90 + (next() - 0.5) * 24 : ly.orient === 'up' ? (next() - 0.5) * 16 : next() * 360;
      out.push({ x: x + Math.cos(nAng) * off, y: y + Math.sin(nAng) * off, scale: size / 10, rot, item: Math.floor(next() * ly.items.length) });
    }
    return out;
  });
}

export function FramedCard({ frame, children, badge }: { frame: FrameId; children: ReactNode; badge: ReactNode }) {
  const kit = FRAME_KITS[frame];
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      setSize((p) => (p && Math.abs(p.w - width) < 1 && Math.abs(p.h - height) < 1 ? p : { w: width, h: height }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const seed = frame.charCodeAt(0) * 131 + frame.length;
  const pieces = useMemo(() => (size ? layout(kit, size.w, size.h, seed) : []), [kit, size, seed]);
  const c = BAND / 2;

  return (
    <div ref={ref} className="relative h-full rounded-[30px]" style={{ padding: BAND }}>
      {/* подложка полосы — видна в щелях между элементами и до первой отрисовки */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-[3px] rounded-[27px] shadow-[0_8px_22px_rgba(10,47,53,0.22)]"
        style={{ background: `linear-gradient(160deg,${kit.base[0]} 0%,${kit.base[1]} 55%,${kit.base[2]} 100%)` }}
      />
      {size && (
        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`}>
          <defs>
            {kit.layers.map((ly, li) =>
              ly.items.map((markup, k) => <g key={`${li}-${k}`} id={`${id}i${li}-${k}`} dangerouslySetInnerHTML={{ __html: markup }} />),
            )}
            {/* контур (вокруг слоя целиком — элементы слипаются в один ком; или у каждого) + тень для объёма */}
            {(['f', 'e'] as const).map((k) => (
              <filter key={k} id={`${id}${k}`} {...(k === 'f' ? { filterUnits: 'userSpaceOnUse', x: -20, y: -20, width: size.w + 40, height: size.h + 40 } : { x: '-30%', y: '-30%', width: '160%', height: '160%' })}>
                <feMorphology in="SourceAlpha" operator="dilate" radius="0.9" result="d" />
                <feFlood floodColor={kit.outline} />
                <feComposite in2="d" operator="in" result="o" />
                <feDropShadow in="o" dx="0.6" dy="1.1" stdDeviation="0.8" floodColor="#000" floodOpacity="0.35" result="os" />
                <feMerge>
                  <feMergeNode in="os" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            ))}
          </defs>
          {pieces.map((layer, li) => (
            <g key={li}>
              <g filter={kit.layers[li].each ? undefined : `url(#${id}f)`}>
                {layer.map((p, i) => (
                  <g key={i} filter={kit.layers[li].each ? `url(#${id}e)` : undefined}>
                    <use href={`#${id}i${li}-${p.item}`} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(0)}) scale(${p.scale.toFixed(2)})`} />
                  </g>
                ))}
              </g>
              {/* провод гирлянды — поверх веток, под лампочками */}
              {li === 0 && kit.wire && <rect x={c} y={c} width={size.w - 2 * c} height={size.h - 2 * c} rx={RADIUS - c} fill="none" stroke={kit.wire} strokeWidth={1.4} />}
            </g>
          ))}
        </svg>
      )}
      {/* тонкий светлый зазор между рамкой и фото — как паспарту у картины */}
      <div className="relative h-full rounded-[18px] bg-[#FFFDF8] p-[3px] [&>article]:rounded-[15px] [&>article]:shadow-none">{children}</div>
      {badge}
    </div>
  );
}
