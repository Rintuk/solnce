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

/* ---------- Горы: из опорных точек хребта строим рваный гребень, тени склонов, снег, ели ---------- */
type Pt = [number, number];
const BASE = 612;

/** Детерминированный «случай» — горы одинаковые при каждом входе */
function rnd(n: number) {
  return ((Math.sin(n * 91.7 + 13.3) * 43758.5453) % 1 + 1) % 1;
}

/** Рваный гребень: между опорными точками — мелкие уступы */
function jag(pts: Pt[], amp: number, seed: number): Pt[] {
  const out: Pt[] = [];
  pts.forEach((p, i) => {
    out.push(p);
    const q = pts[i + 1];
    if (!q) return;
    const n = Math.max(2, Math.round(Math.abs(q[0] - p[0]) / 26));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      const j = (rnd(seed + i * 17 + k) - 0.5) * amp * 2;
      out.push([p[0] + (q[0] - p[0]) * t + j * 0.3, p[1] + (q[1] - p[1]) * t + j]);
    }
  });
  return out;
}

const path = (pts: Pt[]) => `M${pts[0][0]} ${BASE} ` + pts.map((p) => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ') + ` L${pts[pts.length - 1][0]} ${BASE} Z`;
const poly = (pts: Pt[]) => 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L') + ' Z';
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Вершины — точки выше обеих соседних */
function peaks(pts: Pt[]) {
  return pts.map((p, i) => ({ p, l: pts[i - 1], r: pts[i + 1] })).filter((x) => x.l && x.r && x.p[1] < x.l[1] && x.p[1] < x.r[1]);
}

/** Теневой склон: от вершины вниз вправо (свет слева-сверху) */
function shades(pts: Pt[], seed: number) {
  return peaks(pts)
    .map(({ p, r }, i) => {
      const foot: Pt = [p[0] + (r[0] - p[0]) * (0.25 + rnd(seed + i) * 0.25), BASE];
      const mid = lerp(p, foot, 0.5);
      // нижняя граница — косая, вдоль отрога, без отвесных краёв
      return poly([p, r, lerp(r, foot, 0.45), [mid[0] + 10, mid[1] + 6]]);
    })
    .join(' ');
}

/** Снежная шапка с неровным краем и языками снега в расщелинах */
function snow(pts: Pt[], seed: number, minH: number) {
  return peaks(pts)
    .filter(({ p }) => p[1] < minH)
    .map(({ p, l, r }, i) => {
      const depth = 0.3 + rnd(seed + i) * 0.15;
      const a = lerp(p, l, depth);
      const b = lerp(p, r, depth);
      const edge: Pt[] = [];
      const n = 6;
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const x = b[0] + (a[0] - b[0]) * t;
        const y = b[1] + (a[1] - b[1]) * t;
        // языки снега вниз по расщелинам
        const tongue = k % 2 === 0 ? 12 + rnd(seed + i * 7 + k) * 22 : 1 + rnd(seed + i * 5 + k) * 6;
        edge.push([x, y + tongue]);
      }
      return { cap: poly([p, b, ...edge, a]), shade: poly([p, b, ...edge.slice(0, 2), [p[0] + 2, p[1] + (b[1] - p[1]) * 0.9]]) };
    });
}

/** Ели на ближних склонах: по линии гребня, ниже неё */
function trees(pts: Pt[], from: number, to: number, seed: number) {
  const ridgeY = (x: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      if (x >= a[0] && x <= b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
    }
    return BASE;
  };
  let d = '';
  for (let x = from; x < to; x += 9 + rnd(seed + x) * 12) {
    const y0 = ridgeY(x) + 6 + rnd(seed + x * 3) * Math.max(0, BASE - ridgeY(x) - 20);
    const h = 12 + rnd(seed + x * 7) * 12;
    const w = h * 0.36;
    d += `M${x.toFixed(1)} ${(y0 - h).toFixed(1)} L${(x + w).toFixed(1)} ${y0.toFixed(1)} L${(x - w).toFixed(1)} ${y0.toFixed(1)} Z `;
  }
  return d;
}

const DIST: Pt[] = [[-60, 420], [60, 384], [150, 302], [240, 352], [330, 284], [420, 334], [500, 262], [600, 322], [690, 420], [760, 470], [830, 432], [920, 300], [1000, 252], [1090, 312], [1160, 272], [1260, 332], [1340, 292], [1500, 352]];
const FAR: Pt[] = [[-60, 470], [90, 432], [170, 455], [262, 378], [332, 420], [410, 350], [482, 396], [560, 330], [640, 386], [700, 420], [760, 446], [822, 424], [884, 372], [950, 400], [1022, 338], [1100, 392], [1182, 344], [1262, 402], [1352, 368], [1500, 412]];
const NEAR: Pt[] = [[-60, 520], [110, 478], [230, 516], [330, 468], [450, 522], [540, 506], [630, 548], [700, 562], [770, 572], [850, 556], [930, 566], [1010, 522], [1100, 482], [1200, 512], [1300, 470], [1500, 506]];

const DIST_J = jag(DIST, 5, 1);
const FAR_J = jag(FAR, 7, 2);
const NEAR_J = jag(NEAR, 4, 3);
const M = {
  dist: path(DIST_J),
  distSnow: snow(DIST, 11, 360),
  far: path(FAR_J),
  farShade: shades(FAR, 21),
  farSnow: snow(FAR, 31, 410),
  near: path(NEAR_J),
  nearShade: shades(NEAR, 41),
  trees: trees(NEAR_J, -40, 640, 51) + trees(NEAR_J, 900, 1480, 61),
};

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
          <clipPath id={`${id}cfar`}>
            <path d={M.far} />
          </clipPath>
          <clipPath id={`${id}cnear`}>
            <path d={M.near} />
          </clipPath>
          <clipPath id={`${id}cdist`}>
            <path d={M.dist} />
          </clipPath>
          <linearGradient id={`${id}mist`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="ls-mist" stopOpacity="0" />
            <stop offset="0.6" className="ls-mist" stopOpacity="0.75" />
            <stop offset="1" className="ls-mist" stopOpacity="0" />
          </linearGradient>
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

        {/* самый дальний хребет — в дымке */}
        <g className="ls-l2">
          <path d={M.dist} className="ls-dist" />
          <g clipPath={`url(#${id}cdist)`}>
            {M.distSnow.map((c, i) => (
              <path key={i} d={c.cap} className="ls-dist-snow" />
            ))}
          </g>
        </g>

        {/* дальний хребет: склоны в тени, снежные шапки */}
        <g className="ls-l2b">
          <path d={M.far} fill={`url(#${id}far)`} />
          <g clipPath={`url(#${id}cfar)`}>
            <path d={M.farShade} className="ls-far-shade" />
            {M.farSnow.map((c, i) => (
              <g key={i}>
                <path d={c.cap} className="ls-snow" />
                <path d={c.shade} className="ls-snow-shade" />
              </g>
            ))}
          </g>
          {/* туман в долине между хребтами */}
          <rect x="-80" y="470" width="1600" height="120" fill={`url(#${id}mist)`} className="ls-mist-band" />
        </g>

        {/* ближние горы: склоны и ельник */}
        <g className="ls-l3">
          <path d={M.near} className="ls-near" />
          <g clipPath={`url(#${id}cnear)`}>
            <path d={M.nearShade} className="ls-near-shade" />
            <path d={M.trees} className="ls-trees" />
          </g>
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
