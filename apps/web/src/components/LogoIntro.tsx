'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { BRAND } from '@/lib/brand';
import './logo-intro.css';

/**
 * Появление логотипа «Восход» на экране входа (~1,2 с):
 * горы и дом проявляются → солнце поднимается из-за гор → лучи веером →
 * метка падает на дом → волны прорисовываются → буквы «Uplace» въезжают снизу → подпись.
 * Играет при каждом открытии страницы входа (шаги внутри входа его не повторяют — карточка та же).
 * «Уменьшить движение» (часто включается режимом энергосбережения на Android) — только мягкое проявление.
 * Откат: в AuthCard вернуть LogoMark / Wordmark вместо LogoIntroMark / LogoIntroWord.
 */
// Старт — только когда страница загрузилась (фон, шрифты) и браузер реально рисует:
// на телефоне иначе анимация успевает отыграть «за кадром», пока грузится страница.
let readyPromise: Promise<void> | null = null;
function pageReady() {
  if (!readyPromise) {
    readyPromise = new Promise<void>((resolve) => {
      const go = () => requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready ?? Promise.resolve();
      const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise<void>((r) => window.addEventListener('load', () => r(), { once: true }));
      // не ждём дольше 2,5 с — медленный фон не должен держать логотип
      Promise.race([Promise.all([fonts, loaded]), new Promise((r) => setTimeout(r, 2500))]).then(go);
    });
  }
  return readyPromise;
}
function useGo() {
  const [go, setGo] = useState(false);
  useEffect(() => {
    let alive = true;
    pageReady().then(() => {
      if (goAt < 0) goAt = performance.now();
      if (alive) setGo(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  return go ? 'li-go' : 'li-wait';
}

// Диагностика на телефоне: /login?li-debug — табличка внизу (временно, для проверки)
const T0 = typeof performance !== 'undefined' ? performance.now() : 0;
let goAt = -1;
function LiDebug({ svg }: { svg: React.RefObject<SVGSVGElement | null> }) {
  const [txt, setTxt] = useState('');
  useEffect(() => {
    if (!location.search.includes('li-debug')) return;
    const mountAt = Math.round(performance.now() - T0);
    const tick = () => {
      const el = svg.current;
      const anims = el?.getAnimations?.({ subtree: true }) ?? [];
      const box = el?.getBoundingClientRect();
      setTxt(
        [
          navigator.userAgent,
          `reduce-motion: ${matchMedia('(prefers-reduced-motion: reduce)').matches}`,
          `mount: ${mountAt} ms, go: ${goAt < 0 ? '—' : Math.round(goAt - T0) + ' ms'}, now: ${Math.round(performance.now() - T0)} ms`,
          `class: ${el?.getAttribute('class')}, size: ${box ? Math.round(box.width) + '×' + Math.round(box.height) : '—'}`,
          `animations: ${anims.length} [${anims.slice(0, 4).map((a) => `${a.playState}@${Math.round(Number(a.currentTime ?? -1))}`).join(', ')}]`,
          `readyState: ${document.readyState}`,
        ].join(' | '),
      );
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [svg]);
  if (!txt) return null;
  return <pre style={{ position: 'fixed', left: 4, right: 4, bottom: 4, zIndex: 9999, margin: 0, padding: 8, font: '11px/1.35 monospace', whiteSpace: 'pre-wrap', background: 'rgba(0,0,0,.8)', color: '#fff', borderRadius: 8 }}>{txt}</pre>;
}

const WAVES = [
  { d: 'M402 406 C408.3 404.2 427.0 398.2 440 395 C453.0 391.8 466.7 388.8 480 387 C493.3 385.2 506.7 384.3 520 384 C533.3 383.7 546.7 383.7 560 385 C573.3 386.3 586.7 388.8 600 392 C613.3 395.2 626.7 400.0 640 404 C653.3 408.0 666.7 412.8 680 416 C693.3 419.2 706.7 421.3 720 423 C733.3 424.7 746.7 425.8 760 426 C773.3 426.2 786.7 425.5 800 424 C813.3 422.5 827.0 420.2 840 417 C853.0 413.8 871.7 407.0 878 405', c: '#2FA392', w: 22 },
  { d: 'M432 457 C438.3 455.2 457.0 449.2 470 446 C483.0 442.8 496.7 439.7 510 438 C523.3 436.3 536.7 435.8 550 436 C563.3 436.2 576.7 437.0 590 439 C603.3 441.0 616.7 444.2 630 448 C643.3 451.8 656.7 458.0 670 462 C683.3 466.0 696.7 469.8 710 472 C723.3 474.2 736.7 474.8 750 475 C763.3 475.2 776.7 475.3 790 473 C803.3 470.7 820.3 464.0 830 461 C839.7 458.0 845.0 456.0 848 455', c: '#0E3A3F', w: 22 },
  { d: 'M432 505 C438.3 502.8 457.0 495.7 470 492 C483.0 488.3 496.7 484.8 510 483 C523.3 481.2 536.7 480.7 550 481 C563.3 481.3 576.7 482.7 590 485 C603.3 487.3 616.7 490.8 630 495 C643.3 499.2 656.7 506.3 670 510 C683.3 513.7 696.7 515.7 710 517 C723.3 518.3 736.7 518.2 750 518 C763.3 517.8 776.7 517.7 790 516 C803.3 514.3 820.3 510.2 830 508 C839.7 505.8 845.0 503.8 848 503', c: '#2FA392', w: 22 },
  { d: 'M492 531 C500.0 529.8 525.3 524.7 540 524 C554.7 523.3 566.7 524.8 580 527 C593.3 529.2 606.7 532.8 620 537 C633.3 541.2 646.7 547.5 660 552 C673.3 556.5 686.7 561.5 700 564 C713.3 566.5 728.3 567.3 740 567 C751.7 566.7 761.2 563.8 770 562 C778.8 560.2 789.2 557.0 793 556', c: '#2FA392', w: 20 },
];
const RAYS = [
  [493, 183, 535, 200],
  [552, 104, 574, 143],
  [644, 72, 644, 122],
  [736, 104, 714, 143],
];
const UP =
  'M0 0 H1280 V382 L1280 382 L878 382 C871.7 384.0 853.0 390.8 840 394 C827.0 397.2 813.3 399.5 800 401 C786.7 402.5 773.3 403.2 760 403 C746.7 402.8 733.3 401.7 720 400 C706.7 398.3 693.3 396.2 680 393 C666.7 389.8 653.3 385.0 640 381 C626.7 377.0 613.3 372.2 600 369 C586.7 365.8 573.3 363.3 560 362 C546.7 360.7 533.3 360.7 520 361 C506.7 361.3 493.3 362.2 480 364 C466.7 365.8 453.0 368.8 440 372 C427.0 375.2 408.3 381.2 402 383 L0 400 Z';

/** Знак Uplace с анимацией «Восход» (тот же рисунок, что public/logo-mark.svg) */
export function LogoIntroMark({ size = 128 }: { size?: number }) {
  // свои id масок у каждой копии: на странице две копии (обычная и для низких экранов), одна скрыта —
  // с общими id браузер брал бы маску из скрытой и рисунок «плыл»
  const go = useGo();
  const ref = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const up = `li-up-${uid}`;
  const sky = `li-sky-${uid}`;
  const sun = `li-sun-${uid}`;
  return (
    <>
    <LiDebug svg={ref} />
    <svg
      ref={ref}
      viewBox="384 54 512 528"
      width={size}
      height={Math.round(size * 1.03)}
      aria-hidden="true"
      className={`logo-intro ${go}`}
    >
      <defs>
        <clipPath id={up}>
          <path d={UP} />
        </clipPath>
        {/* солнце видно только над подножием гор — «встаёт из-за хребта» */}
        <clipPath id={sky}>
          <rect x="384" y="0" width="512" height="330" />
        </clipPath>
        <mask id={sun} maskUnits="userSpaceOnUse" x="0" y="0" width="1280" height="714">
          <rect width="1280" height="714" fill="#fff" />
          <path d="M558 205 L640 301 L684 255 L684 440 L380 440 Z" fill="#000" stroke="#000" strokeWidth="20" strokeLinejoin="round" />
          <path d="M648 306 L758 196 L878 316" fill="none" stroke="#000" strokeWidth="40" strokeLinejoin="miter" />
        </mask>
      </defs>
      <g stroke="#0E3A3F" strokeWidth="16" strokeLinecap="round">
        {RAYS.map(([x1, y1, x2, y2], i) => (
          <line key={i} className={`li-ray li-ray${i}`} x1={x2} y1={y2} x2={x1} y2={y1} pathLength={1} />
        ))}
      </g>
      <g clipPath={`url(#${sky})`}>
        <g mask={`url(#${sun})`}>
          <g className="li-sun">
            <circle cx="648" cy="244" r="69" fill="#F2552F" />
            <path d="M575 213 A80 80 0 0 1 721 213" fill="none" stroke="#0E3A3F" strokeWidth="15" />
          </g>
        </g>
      </g>
      <g className="li-land" clipPath={`url(#${up})`}>
        <path d="M558 205 L640 301 L684 255 L684 440 L380 440 Z M558 233 L604 289 L576 279 L546 313 L541 313 L539 288 L510 300 Z" fill="#0E3A3F" fillRule="evenodd" />
        <rect x="821" y="212" width="26" height="60" fill="#0E3A3F" />
        <path d="M648 306 L758 196 L878 316" fill="none" stroke="#0E3A3F" strokeWidth="20" strokeLinejoin="miter" strokeLinecap="round" />
        <line x1="846" y1="300" x2="846" y2="440" stroke="#0E3A3F" strokeWidth="20" />
      </g>
      <g className="li-pin">
        <path d="M759 380 L732 333 A31 31 0 1 1 786 333 Z" fill="#0E3A3F" stroke="#0E3A3F" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="759" cy="316" r="19.5" fill="#EFE8D8" />
        <circle cx="759" cy="316" r="15.5" fill="#F2552F" />
      </g>
      {WAVES.map((w, i) => (
        <path key={i} className={`li-wave li-wave${i}`} d={w.d} fill="none" stroke={w.c} strokeWidth={w.w} strokeLinecap="round" pathLength={1} />
      ))}
    </svg>
    </>
  );
}

/** «Uplace» — буквы въезжают снизу одна за другой */
export function LogoIntroWord({ className = '' }: { className?: string }) {
  const go = useGo();
  return (
    <span className={`li-word ${go} font-brand font-bold tracking-tight text-ink ${className}`} aria-label={BRAND.name}>
      {BRAND.name.split('').map((ch, i) => (
        <span key={i} aria-hidden="true" style={{ animationDelay: `${0.62 + i * 0.05}s` }}>
          {ch}
        </span>
      ))}
    </span>
  );
}

/** Подпись проявляется последней */
export function LogoIntroTagline({ className = '', children }: { className?: string; children: React.ReactNode }) {
  const go = useGo();
  return <span className={`li-tag ${go} ${className}`}>{children}</span>;
}
