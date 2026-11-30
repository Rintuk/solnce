/**
 * Акварельные мазки бирюзы и песка: размытые пятна с рваным краем
 * (шум feTurbulence + смещение). Пятна лежат внутри холста с запасом,
 * чтобы размытие не упиралось в край SVG. Чисто декоративный фон.
 */
export function Watercolor({ className = '' }: { className?: string }) {
  return (
    <svg className={`pointer-events-none absolute overflow-visible ${className}`} viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter id="wc-edge" x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="55" xChannelSelector="R" yChannelSelector="G" result="warp" />
          <feGaussianBlur in="warp" stdDeviation="14" />
        </filter>
      </defs>
      <g filter="url(#wc-edge)">
        {/* Бирюза слева */}
        <path d="M70 230 C 120 130, 260 120, 320 210 C 370 290, 290 390, 180 390 C 100 390, 30 320, 70 230 Z" fill="#7FD1C6" opacity=".5" />
        <path d="M120 360 C 170 320, 250 340, 265 390 C 280 440, 200 470, 140 455 C 90 440, 80 395, 120 360 Z" fill="#2EC4B6" opacity=".25" />
        {/* Песок справа сверху и снизу */}
        <path d="M700 80 C 790 50, 900 90, 920 170 C 940 240, 860 280, 780 265 C 700 250, 630 130, 700 80 Z" fill="#E9D8A6" opacity=".65" />
        <path d="M720 330 C 800 300, 910 340, 925 410 C 940 470, 860 500, 780 485 C 700 470, 650 370, 720 330 Z" fill="#E9C98E" opacity=".5" />
      </g>
    </svg>
  );
}
