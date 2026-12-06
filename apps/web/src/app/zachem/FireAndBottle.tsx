'use client';

import { useEffect, useRef } from 'react';

/**
 * Живой костёр: пламя из частиц (белый жар → жёлтый → оранжевый → красный),
 * дымок, искры, дрова шалашом с тлеющими концами. Касание — вспыхивает.
 */
export function Campfire() {
  const ref = useRef<HTMLCanvasElement>(null);
  const flare = useRef(0);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext('2d');
    if (!g) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let W = 0;
    let H = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = () => {
      const r = c.getBoundingClientRect();
      W = r.width;
      H = r.height;
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();

    type P = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; kind: 0 | 1 | 2 };
    const ps: P[] = [];
    const spawn = (kind: 0 | 1 | 2) => {
      const base = H * 0.8;
      if (kind === 0) {
        // язык пламени
        ps.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: base, vx: (Math.random() - 0.5) * 0.2, vy: -(1.1 + Math.random() * 1.3), life: 0, max: 30 + Math.random() * 30, r: W * (0.05 + Math.random() * 0.05), kind });
      } else if (kind === 1) {
        // искра
        ps.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.2, y: base - H * 0.2, vx: (Math.random() - 0.5) * 1.2, vy: -(1.6 + Math.random() * 2.2), life: 0, max: 50 + Math.random() * 40, r: 1 + Math.random() * 1.3, kind });
      } else {
        // дымок
        ps.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.1, y: base - H * 0.38, vx: (Math.random() - 0.5) * 0.3 + 0.15, vy: -(0.35 + Math.random() * 0.3), life: 0, max: 120 + Math.random() * 60, r: W * 0.06, kind });
      }
    };

    const logs = () => {
      // дрова шалашом: три полена с корой и тлеющими концами
      const cx = W / 2;
      const by = H * 0.86;
      const log = (x1: number, y1: number, x2: number, y2: number, w: number) => {
        const grd = g.createLinearGradient(x1, y1 - w, x1, y1 + w);
        grd.addColorStop(0, '#7a4a2a');
        grd.addColorStop(0.5, '#4e2c17');
        grd.addColorStop(1, '#2b170c');
        g.strokeStyle = grd;
        g.lineWidth = w;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.stroke();
        // тлеющий конец
        const ember = g.createRadialGradient(x2, y2, 0, x2, y2, w * 0.9);
        ember.addColorStop(0, 'rgba(255,170,60,0.95)');
        ember.addColorStop(1, 'rgba(255,90,30,0)');
        g.fillStyle = ember;
        g.beginPath();
        g.arc(x2, y2, w * 0.9, 0, Math.PI * 2);
        g.fill();
      };
      log(cx - W * 0.42, by + 2, cx + W * 0.06, by - H * 0.2, W * 0.085);
      log(cx + W * 0.42, by + 2, cx - W * 0.06, by - H * 0.2, W * 0.085);
      log(cx - W * 0.3, by + 6, cx + W * 0.3, by - 2, W * 0.075);
      // камни вокруг кострища
      for (let i = 0; i < 9; i++) {
        const an = Math.PI * (0.05 + i * 0.1125);
        const sx = cx - Math.cos(an) * W * 0.44;
        const sy = by + 4 + Math.sin(an) * H * 0.045;
        const sr = W * (0.045 + ((i * 37) % 5) * 0.004);
        const sg = g.createRadialGradient(sx - sr * 0.3, sy - sr * 0.4, 0, sx, sy, sr * 1.1);
        sg.addColorStop(0, '#a99a92');
        sg.addColorStop(0.6, '#6c5c5a');
        sg.addColorStop(1, '#3a2c2e');
        g.fillStyle = sg;
        g.beginPath();
        g.ellipse(sx, sy, sr * 1.15, sr * 0.75, 0, 0, Math.PI * 2);
        g.fill();
      }
      // угли под огнём
      const coals = g.createRadialGradient(cx, by - 4, 0, cx, by - 4, W * 0.28);
      coals.addColorStop(0, 'rgba(255,200,90,0.95)');
      coals.addColorStop(0.5, 'rgba(255,110,40,0.55)');
      coals.addColorStop(1, 'rgba(120,30,10,0)');
      g.fillStyle = coals;
      g.beginPath();
      g.ellipse(cx, by - 2, W * 0.28, H * 0.06, 0, 0, Math.PI * 2);
      g.fill();
    };

    let raf = 0;
    let visible = true;
    let t = 0;
    const frame = () => {
      raf = 0;
      if (!visible) return;
      t++;
      g.clearRect(0, 0, W, H);
      const boost = flare.current;
      const rate = 5 + Math.round(boost * 7);
      for (let i = 0; i < rate; i++) spawn(0);
      if (Math.random() < 0.12 + boost * 0.6) spawn(1);
      if (t % 9 === 0) spawn(2);
      flare.current = Math.max(0, boost - 0.02);

      // дым — под огнём, обычное наложение
      g.globalCompositeOperation = 'source-over';
      for (const p of ps) {
        if (p.kind !== 2) continue;
        const k = p.life / p.max;
        g.fillStyle = `rgba(90,80,90,${0.12 * (1 - k)})`;
        g.beginPath();
        g.arc(p.x, p.y, p.r * (1 + k * 2.2), 0, Math.PI * 2);
        g.fill();
      }
      logs();
      // пламя и искры — светятся (сложение цветов)
      g.globalCompositeOperation = 'lighter';
      for (const p of ps) {
        if (p.kind === 2) continue;
        const k = p.life / p.max;
        if (p.kind === 0) {
          // цвет по возрасту: белый жар → жёлтый → оранжевый → красный
          const r = 255;
          const gg = Math.round(240 - k * 190);
          const b = Math.round(170 - Math.min(1, k * 2.2) * 170);
          const a = (1 - k) * 0.42;
          const rad = p.r * (1 - k * 0.55);
          const grd = g.createRadialGradient(0, 0, 0, 0, 0, rad);
          grd.addColorStop(0, `rgba(${r},${gg},${b},${a})`);
          grd.addColorStop(1, `rgba(${r},${Math.max(0, gg - 80)},0,0)`);
          g.fillStyle = grd;
          // язык вытянут вверх и наклонён по ходу движения
          g.save();
          g.translate(p.x, p.y);
          g.rotate(Math.atan2(p.vx, -p.vy) * 0.6);
          g.scale(0.75, 1.5 + k);
          g.beginPath();
          g.arc(0, 0, rad, 0, Math.PI * 2);
          g.fill();
          g.restore();
        } else {
          g.fillStyle = `rgba(255,${Math.round(220 - k * 120)},120,${1 - k})`;
          g.beginPath();
          g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.globalCompositeOperation = 'source-over';
      // движение: пламя сужается к верху и колышется
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.life++;
        if (p.kind === 0) {
          p.vx += (W / 2 - p.x) * 0.0028 + Math.sin(t * 0.07 + p.y * 0.08) * 0.03;
          p.vy *= 0.995;
        } else if (p.kind === 1) {
          p.vx += Math.sin(t * 0.1 + p.life * 0.3) * 0.05;
          p.vy *= 0.99;
        }
        p.x += p.vx;
        p.y += p.vy;
        if (p.life > p.max || p.y < -20) ps.splice(i, 1);
      }
      raf = requestAnimationFrame(frame);
    };
    if (reduced) {
      for (let i = 0; i < 40; i++) {
        spawn(0);
        ps[ps.length - 1].life = Math.random() * 20;
      }
      frame();
      cancelAnimationFrame(raf);
      return;
    }
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting && document.visibilityState === 'visible';
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(c);
    const onResize = () => size();
    window.addEventListener('resize', onResize);
    raf = requestAnimationFrame(frame);
    return () => {
      visible = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <button type="button" aria-label="Костёр — нажми, и он вспыхнет" className="why-fire2" onClick={() => (flare.current = 1)}>
      <span className="why-fire2-light" aria-hidden="true" />
      <canvas ref={ref} aria-hidden="true" />
    </button>
  );
}

/** Бутылка с запиской: стекло с бликами, свёрнутая записка внутри, наполовину в воде, круги вокруг */
export function Bottle({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" aria-label="Открыть записку из бутылки" className="why-bottle2" onClick={onOpen}>
      <span className="ring r1" aria-hidden="true" />
      <span className="ring r2" aria-hidden="true" />
      <span className="ring r3" aria-hidden="true" />
      <svg viewBox="0 0 170 64" aria-hidden="true" className="bottle-svg">
        <defs>
          <linearGradient id="bt-glass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d8f7e8" stopOpacity="0.7" />
            <stop offset="0.35" stopColor="#5fbf98" stopOpacity="0.55" />
            <stop offset="0.75" stopColor="#2c7f60" stopOpacity="0.7" />
            <stop offset="1" stopColor="#164c39" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="bt-paper" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff6dd" />
            <stop offset="0.5" stopColor="#f0dcb0" />
            <stop offset="1" stopColor="#d4b47e" />
          </linearGradient>
          <linearGradient id="bt-cork" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d9a56b" />
            <stop offset="1" stopColor="#8f5d2e" />
          </linearGradient>
          <linearGradient id="bt-water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f3a48a" stopOpacity="0.15" />
            <stop offset="1" stopColor="#7a4a6e" stopOpacity="0.75" />
          </linearGradient>
          <clipPath id="bt-shape">
            <path d="M14 18 C6 22 6 42 14 46 L104 47 C116 47 122 42 128 38 L140 36 L140 28 L128 26 C122 22 116 17 104 17 Z" />
          </clipPath>
        </defs>
        {/* записка внутри */}
        <g clipPath="url(#bt-shape)">
          <rect x="0" y="0" width="170" height="64" fill="url(#bt-glass)" />
          <rect x="26" y="23" width="60" height="18" rx="9" fill="url(#bt-paper)" />
          <path d="M30 24 Q 56 22 82 24" stroke="#c9a46e" strokeWidth="1" fill="none" />
          <rect x="52" y="22.5" width="4" height="19" fill="#c2410c" opacity="0.85" />
          {/* под водой — темнее */}
          <rect x="0" y="38" width="170" height="30" fill="url(#bt-water)" />
        </g>
        {/* контур стекла и блики */}
        <path d="M14 18 C6 22 6 42 14 46 L104 47 C116 47 122 42 128 38 L140 36 L140 28 L128 26 C122 22 116 17 104 17 Z" fill="none" stroke="#174d3b" strokeOpacity="0.55" strokeWidth="1.4" />
        <path d="M18 21 Q 60 18 104 20" stroke="#fff" strokeOpacity="0.75" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M112 22 Q 124 25 132 28" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <circle cx="20" cy="30" r="1.6" fill="#fff" opacity="0.8" />
        {/* горлышко и пробка */}
        <rect x="139" y="27" width="8" height="10" rx="1.5" fill="#2c7f60" opacity="0.8" />
        <rect x="146" y="26" width="12" height="12" rx="2.5" fill="url(#bt-cork)" />
        <path d="M148 29 h8 M148 33 h8" stroke="#7a4a20" strokeOpacity="0.5" strokeWidth="0.8" />
        {/* линия воды с пеной */}
        <path className="waterline" d="M0 39 Q 12 36 24 39 T 48 39 T 72 39 T 96 39 T 120 39 T 144 39 T 170 39" stroke="#fff" strokeOpacity="0.85" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    </button>
  );
}
