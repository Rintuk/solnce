'use client';

import { useEffect, useRef, useState } from 'react';
import { asset } from '@/lib/routes';

/**
 * «Логотип из искр»: тысячи частиц в цветах бренда собираются в знак Uplace,
 * разлетаются от пальца или курсора и сами собираются обратно; через несколько секунд
 * перетекают в надпись «Лето на Иссык-Куле» и обратно в знак.
 */
type Pt = { x: number; y: number; c: string };

const SPARKS = ['#FF6B4A', '#00A896', '#2EC4B6', '#F2B544', '#0A2F35'];

/** Точки фигуры: рисуем её на скрытом холсте и берём непрозрачные пиксели с шагом */
function sample(draw: (g: CanvasRenderingContext2D) => void, w: number, h: number, step: number, recolor?: (x: number, y: number) => string): Pt[] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return [];
  draw(g);
  const data = g.getImageData(0, 0, w, h).data;
  const pts: Pt[] = [];
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4;
      if (data[i + 3] > 140) {
        const jx = x + (Math.random() - 0.5) * step * 0.6;
        const jy = y + (Math.random() - 0.5) * step * 0.6;
        pts.push({ x: jx, y: jy, c: recolor ? recolor(x, y) : `rgb(${data[i]},${data[i + 1]},${data[i + 2]})` });
      }
    }
  }
  return pts;
}

export function ParticleHero() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setReduced(true);
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = 0;
    let H = 0;
    let dpr = 1;
    let raf = 0;
    let running = true;
    let shapes: Pt[][] = [];
    let current = 0;
    let shapeSince = 0;
    // частицы: позиция, скорость, цель, цвет (текущий и целевой), размер
    type P = { x: number; y: number; vx: number; vy: number; tx: number; ty: number; c: string; r: number; seed: number };
    let ps: P[] = [];
    const pointer = { x: -9999, y: -9999, active: false, burst: 0 };
    const img = new Image();
    img.src = asset('/logo-mark.svg');

    const build = async () => {
      const rect = canvas.getBoundingClientRect();
      W = Math.max(320, Math.round(rect.width));
      H = Math.max(420, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const mobile = W < 640;
      const step = mobile ? 5 : 6;

      // 1) знак Uplace — цвета берём из самого логотипа
      await (img.complete ? Promise.resolve() : new Promise((r) => (img.onload = r)));
      const size = Math.min(W * (mobile ? 0.78 : 0.42), H * 0.56);
      const lx = (W - size) / 2;
      const ly = H * 0.42 - size * 0.55;
      const logo = sample((g) => g.drawImage(img, lx, ly, size, size * (528 / 512)), W, H, step);

      // 2) надпись — основным шрифтом сайта (в шрифте логотипа нет кириллицы); цвет: верх — тёмный, низ — бирюза и коралл
      await document.fonts?.ready;
      const fam = getComputedStyle(document.documentElement).getPropertyValue('--font-inter').trim() || 'sans-serif';
      // на телефоне строки короче: «Лето на / Иссык-Куле» — буквы крупнее
      const lines = mobile ? ['Лето на', 'Иссык-Куле'] : ['Лето', 'на Иссык-Куле'];
      let fs = Math.min(W * (mobile ? 0.2 : 0.11), H * 0.16);
      // длинная строка должна влезать в ширину экрана с полями
      {
        const m = document.createElement('canvas').getContext('2d');
        if (m) {
          m.font = `800 ${fs}px ${fam}`;
          const wide = Math.max(...lines.map((l) => m.measureText(l).width));
          if (wide > W * 0.9) fs *= (W * 0.9) / wide;
        }
      }
      const text = sample(
        (g) => {
          g.fillStyle = '#000';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.font = `800 ${fs}px ${fam}`;
          g.fillText(lines[0], W / 2, H * 0.42 - fs * 0.58);
          g.fillText(lines[1], W / 2, H * 0.42 + fs * 0.58);
        },
        W,
        H,
        Math.max(3, step - 1),
        (_x, y) => (y < H * 0.42 ? '#0A2F35' : Math.random() < 0.5 ? '#00A896' : '#FF6B4A'),
      );
      shapes = [logo, text];

      const n = Math.max(logo.length, text.length);
      const old = ps;
      ps = Array.from({ length: n }, (_, i) => {
        const o = old[i];
        const t = logo[i % logo.length];
        return {
          // первый запуск — искры влетают со всех сторон
          x: o ? o.x : W / 2 + (Math.random() - 0.5) * W * 1.4,
          y: o ? o.y : H / 2 + (Math.random() - 0.5) * H * 1.4,
          vx: 0,
          vy: 0,
          tx: t.x,
          ty: t.y,
          c: o ? o.c : SPARKS[i % SPARKS.length],
          r: (mobile ? 1.3 : 1.5) + Math.random() * 1.1,
          seed: Math.random() * 1000,
        };
      });
      current = 0;
      shapeSince = performance.now();
      setTarget(0);
    };

    /** Перестроиться в фигуру k: лишние частицы дублируют точки фигуры */
    const setTarget = (k: number) => {
      const pts = shapes[k];
      if (!pts?.length) return;
      // перемешиваем назначение, чтобы перетекание шло «вихрем», а не строками
      const order = pts.map((_, i) => i).sort(() => Math.random() - 0.5);
      ps.forEach((p, i) => {
        const t = pts[order[i % order.length]];
        p.tx = t.x;
        p.ty = t.y;
        p.c = t.c;
      });
    };

    const frame = (now: number) => {
      raf = 0;
      if (!running) return;
      // смена фигуры: знак 5 с, надпись 6 с
      const hold = current === 0 ? 5000 : 6000;
      if (shapes.length > 1 && now - shapeSince > hold) {
        current = (current + 1) % shapes.length;
        shapeSince = now;
        setTarget(current);
      }

      ctx.clearRect(0, 0, W, H);
      const t = now / 1000;
      const R = W < 640 ? 70 : 110;
      const burst = pointer.burst;
      for (const p of ps) {
        // пружина к цели + лёгкое «дыхание»
        const wob = 0.6 * Math.sin(t * 1.7 + p.seed);
        const ax = (p.tx + wob - p.x) * 0.045;
        const ay = (p.ty + Math.cos(t * 1.3 + p.seed) * 0.6 - p.y) * 0.045;
        p.vx = (p.vx + ax) * 0.86;
        p.vy = (p.vy + ay) * 0.86;
        // отталкивание от пальца/курсора
        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          const rr = R * (1 + burst * 2.2);
          if (d2 < rr * rr) {
            const d = Math.sqrt(d2) || 1;
            const f = (1 - d / rr) * (6 + burst * 26);
            p.vx += (dx / d) * f;
            p.vy += (dy / d) * f;
          }
        }
        p.x += p.vx;
        p.y += p.vy;
        // искры, которые несутся быстро, светятся ярче
        const speed = Math.min(1, Math.abs(p.vx) + Math.abs(p.vy));
        ctx.globalAlpha = 0.72 + speed * 0.28;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + speed * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      pointer.burst *= 0.9;
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (!raf && running) raf = requestAnimationFrame(frame);
    };
    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
    };
    const onMove = (e: PointerEvent) => {
      local(e);
      pointer.active = true;
    };
    const onDown = (e: PointerEvent) => {
      local(e);
      pointer.active = true;
      pointer.burst = 1; // касание — искры разлетаются сильнее
    };
    const onLeave = () => {
      pointer.active = false;
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerleave', onLeave);
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') onLeave();
    };
    canvas.addEventListener('pointerup', onUp);

    // не тратим батарею, когда экран не виден
    const io = new IntersectionObserver(([en]) => {
      running = en.isIntersecting && document.visibilityState === 'visible';
      if (running) start();
    });
    io.observe(canvas);
    const onVis = () => {
      running = document.visibilityState === 'visible';
      if (running) start();
    };
    document.addEventListener('visibilitychange', onVis);

    let resizeT: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clearTimeout(resizeT);
      resizeT = setTimeout(() => void build(), 200);
    };
    window.addEventListener('resize', onResize);

    void build().then(start);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('pointerup', onUp);
    };
  }, []);

  if (reduced) return null;
  return <canvas ref={ref} className="leto-sparks" aria-hidden="true" />;
}
