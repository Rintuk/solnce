/**
 * Из чего «слеплены» рамки объявлений: у каждой рамки свои элементы (снежинки, звёзды, вершины…),
 * которые раскладываются по периметру карточки внахлёст в два слоя. Рисует их components/FramedCard.
 * Элементы заданы SVG-разметкой в координатах «радиус ≈ 10», верх элемента — к −y.
 */
import type { FrameId } from '@solnce/types';

export type FrameLayer = {
  /** варианты элементов слоя, выбираются случайно */
  items: string[];
  /** шаг по периметру, px */
  step: number;
  /** радиус элемента, px: от и до */
  size: [number, number];
  /** сдвиг от средней линии полосы наружу (+) или внутрь (−), px: от и до */
  off: [number, number];
  /** 'out' — верх элемента смотрит наружу (вершины, лампочки), 'up' — всегда стоит прямо (снеговики), 'any' — любой поворот */
  orient: 'out' | 'up' | 'any';
  /** контур у каждого элемента отдельно (иначе — вокруг слоя целиком) */
  each?: boolean;
};
export type FrameKit = {
  /** градиент подложки: светлый → тёмный */
  base: [string, string, string];
  /** контур слоёв — элементы слипаются, но не сливаются с фоном */
  outline: string;
  /** провод по периметру (гирлянда) */
  wire?: string;
  layers: [FrameLayer, FrameLayer];
};

const rot6 = (d: string, attrs: string) => [0, 60, 120, 180, 240, 300].map((a) => `<path d="${d}" transform="rotate(${a})" ${attrs}/>`).join('');
const rotN = (n: number, inner: string) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i})">${inner}</g>`).join('');

function star(points: number, outer: number, inner: number): string {
  const p: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = (Math.PI * i) / points - Math.PI / 2;
    p.push(`${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${p.join('L')}Z`;
}

/* ---------- Снежинки ---------- */
const flake = (arm: string, color: string) => `<g stroke="${color}" fill="${color}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${rot6(arm, '')}<circle r="1.9"/></g>`;
const ARMS = ['M0 0V-10M0 -4.2L-2.6 -6.6M0 -4.2L2.6 -6.6M0 -7L-1.8 -8.8M0 -7L1.8 -8.8', 'M0 0V-10M0 -5.5L-3 -7.5M0 -5.5L3 -7.5M-1.2 -9.2L0 -10L1.2 -9.2', 'M0 0V-9.5M-2 -6.2L0 -8L2 -6.2'];

/* ---------- Море: звёзды, ракушки ---------- */
const starfish = (fill: string) =>
  `<path d="${star(5, 10, 4.3)}" fill="${fill}" stroke="#D0602F" stroke-width="0.9" stroke-linejoin="round"/>` +
  rotN(5, '<circle cy="-5.6" r="0.9" fill="#FFE6CC"/>') +
  '<circle r="1.3" fill="#FFE6CC"/>';
const shell = `<path d="M0 8 L-9 -1.5 Q0 -12.5 9 -1.5 Z" fill="#FFF3E3" stroke="#C98A5C" stroke-width="0.9" stroke-linejoin="round"/><path d="M0 8L-5.5 -6.5M0 8L-1.8 -8.6M0 8L1.8 -8.6M0 8L5.5 -6.5" stroke="#D9A57A" stroke-width="0.8"/><path d="M-3 8.5H3L2 10.5H-2Z" fill="#F3D2B0"/>`;
const pearl = '<circle r="5" fill="#FFF8EE" stroke="#E7C9A8" stroke-width="0.8"/><circle cx="-1.6" cy="-1.8" r="1.4" fill="#fff"/>';

/* ---------- Озеро: волны, чайки, пена ---------- */
const wave = (fill: string) => `<path d="M-10 6 C-9 -4 0 -9.5 6 -5.5 C9.5 -3 8.5 2 4.5 2 C2 2 1.2 -0.6 3 -1.4 C-2 -2.4 -5.5 2 -6 6 Z" fill="${fill}" stroke="#fff" stroke-width="0.8" stroke-linejoin="round"/>`;
const gull = '<path d="M-9 1 Q-5 -5 0 0.5 Q5 -5 9 1" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
const foam = '<circle r="4" fill="#E6FFFB"/><circle cx="5" cy="3" r="2.4" fill="#E6FFFB"/><circle cx="-4.5" cy="3.5" r="2" fill="#E6FFFB"/>';

/* ---------- Горы: вершины со снегом, ели ---------- */
const peak = (fill: string) => `<path d="M-10 8 L0 -10 L10 8 Z" fill="${fill}" stroke-linejoin="round"/><path d="M-4.4 -2 L0 -10 L4.4 -2 L2.1 -3.6 L0 -1.3 L-2.1 -3.6 Z" fill="#fff"/>`;
const fir = '<path d="M0 -10 L5.5 -2 L2.8 -2 L7.5 5 L-7.5 5 L-2.8 -2 L-5.5 -2 Z" fill="#2F7A56" stroke-linejoin="round"/><rect x="-1.3" y="5" width="2.6" height="3.5" fill="#6B4A2B"/><path d="M0 -10 L2.4 -6.5 L-2.4 -6.5Z" fill="#fff"/>';

/* ---------- Новогодние снеговики на сугробах ---------- */
const topHat = '<rect x="-3" y="-13" width="6" height="4.4" rx="0.6" fill="#1F2A44"/><rect x="-3" y="-10.2" width="6" height="1.1" fill="#E23B3B"/><rect x="-4.7" y="-9.2" width="9.4" height="1.4" rx="0.7" fill="#1F2A44"/>';
const bobble = '<path d="M-4 -8.4 Q-4 -13 0 -13 Q4 -13 4 -8.4Z" fill="#E23B3B"/><rect x="-4.4" y="-9.2" width="8.8" height="1.8" rx="0.9" fill="#fff"/><circle cy="-13.4" r="1.5" fill="#fff"/>';
const snowman = (hat: string, scarf: string) =>
  `<circle cy="4.4" r="5.8" fill="#fff"/><ellipse cx="2.2" cy="6.4" rx="3" ry="2.6" fill="#DDE9F7"/><circle cy="-4.4" r="4" fill="#fff"/>${hat}` +
  '<circle cx="-1.4" cy="-5.2" r="0.6" fill="#1F2A44"/><circle cx="1.4" cy="-5.2" r="0.6" fill="#1F2A44"/><path d="M0 -4.2 L3.8 -3.6 L0 -3.1Z" fill="#F28C28"/>' +
  `<path d="M-3.8 -1.4 Q0 0.3 3.8 -1.4 L3.8 0.1 Q0 1.8 -3.8 0.1Z" fill="${scarf}"/><rect x="1.5" y="-0.4" width="1.9" height="4.4" rx="0.7" fill="${scarf}"/>` +
  '<circle cx="-0.4" cy="3.2" r="0.65" fill="#1F2A44"/><circle cx="-0.4" cy="6" r="0.65" fill="#1F2A44"/>';
const drift = '<circle r="5.5" fill="#fff"/><circle cx="-6" cy="2.6" r="4" fill="#fff"/><circle cx="6" cy="2.2" r="4.4" fill="#F1F6FD"/>';
const snowball = '<circle r="3.4" fill="#fff"/><circle cx="-1" cy="-1" r="1" fill="#F7FBFF"/>';

/* ---------- Эдельвейс ---------- */
const edelweiss = rotN(8, '<ellipse cy="-5.4" rx="2.6" ry="5" fill="#FFFFFF" stroke="#C4D3BA" stroke-width="0.6"/>') + '<circle r="2.6" fill="#E9C46A"/><circle cx="-1" cy="-0.8" r="0.8" fill="#F7DE95"/><circle cx="1.1" cy="0.6" r="0.8" fill="#C99A3A"/>';
const leaf = '<path d="M0 10 Q-6.5 0 0 -10 Q6.5 0 0 10Z" fill="#7DB862" stroke="#3E6B2F" stroke-width="0.8"/><path d="M0 8 V-7" stroke="#3E6B2F" stroke-width="0.7"/>';

/* ---------- Солнце ---------- */
const sunny = rotN(8, '<path d="M-1.6 -6.8 L0 -10.5 L1.6 -6.8Z" fill="#FFE9A8"/>') + '<circle r="5.6" fill="#FFD35A" stroke="#F2A93B" stroke-width="0.8"/><circle cx="-1.8" cy="-1.8" r="1.6" fill="#FFF0B8"/>';
const sparkle = `<path d="${star(4, 9, 2.2)}" fill="#FFF4D0"/>`;

/* ---------- Новогодняя гирлянда: лампочки на проводе, еловые ветки ---------- */
const bulb = (fill: string) =>
  `<rect x="-2.2" y="-11" width="4.4" height="3.6" rx="0.8" fill="#D8CFAE"/><path d="M0 -7.8 C4.4 -7.8 5.2 -1.8 3.6 2.2 C2.6 5 1.2 7.2 0 7.2 C-1.2 7.2 -2.6 5 -3.6 2.2 C-5.2 -1.8 -4.4 -7.8 0 -7.8Z" fill="${fill}"/><ellipse cx="-1.5" cy="-3" rx="1" ry="2.2" fill="#fff" opacity="0.6"/>`;
const sprig = '<path d="M0 10V-10M0 6L-6 2M0 6L6 2M0 1L-6 -3M0 1L6 -3M0 -4L-5 -8M0 -4L5 -8" stroke="#3E8E5E" stroke-width="1.7" stroke-linecap="round" fill="none"/>';

export const FRAME_KITS: Record<FrameId, FrameKit> = {
  snow: {
    base: ['#5E93D6', '#2F63A8', '#24507E'],
    outline: '#2A5C9C',
    layers: [
      { items: ARMS.map((a) => flake(a, '#CFE3FA')), step: 24, size: [12, 16], off: [-1.5, 3.5], orient: 'any', each: true },
      { items: ARMS.map((a) => flake(a, '#FFFFFF')), step: 19, size: [8, 12], off: [-2, 4], orient: 'any', each: true },
    ],
  },
  sea: {
    base: ['#F59A6E', '#E8673F', '#C24E28'],
    outline: '#A63D18',
    layers: [
      { items: [shell, pearl, shell], step: 22, size: [10, 13], off: [-1, 3], orient: 'out' },
      { items: [starfish('#FFB27A'), starfish('#FF9466'), pearl], step: 20, size: [8, 12], off: [-2, 3.5], orient: 'any' },
    ],
  },
  lake: {
    base: ['#2BB3A5', '#00897B', '#00695C'],
    outline: '#00564B',
    layers: [
      { items: [wave('#BFF3EA'), wave('#9EE8DC'), foam], step: 18, size: [11, 14], off: [-1, 3], orient: 'out' },
      { items: [gull, foam, wave('#E6FFFB')], step: 24, size: [7, 10], off: [-1, 3], orient: 'out' },
    ],
  },
  mount: {
    base: ['#4479B6', '#24507E', '#16365A'],
    outline: '#0F2742',
    layers: [
      { items: [peak('#7FA6D4'), peak('#A9C6E8')], step: 13, size: [10, 13], off: [-2.5, 1], orient: 'out' },
      { items: [fir, peak('#C4D9F0'), fir], step: 23, size: [7, 10], off: [-2, 2], orient: 'out' },
    ],
  },
  snowman: {
    base: ['#D8423A', '#B3261E', '#7E1A14'],
    outline: '#5A100C',
    layers: [
      { items: [drift, snowball, drift], step: 13, size: [8, 11], off: [-1, 3], orient: 'any' },
      { items: [snowman(topHat, '#2E8B57'), snowman(bobble, '#F4C06A'), snowman(topHat, '#E23B3B')], step: 34, size: [12.5, 14.5], off: [0, 2.5], orient: 'up', each: true },
    ],
  },
  edel: {
    base: ['#5E9248', '#3E6B2F', '#2A4D1F'],
    outline: '#1C3514',
    layers: [
      { items: [leaf], step: 15, size: [10, 13], off: [-1, 4], orient: 'any' },
      { items: [edelweiss], step: 22, size: [9, 12], off: [-2, 3], orient: 'any' },
    ],
  },
  sun: {
    base: ['#FF9A72', '#FF6B4A', '#DE4A2C'],
    outline: '#A8321C',
    layers: [
      { items: [sparkle], step: 16, size: [8, 11], off: [-1, 4], orient: 'any' },
      { items: [sunny], step: 24, size: [10, 13], off: [-2, 3], orient: 'any' },
    ],
  },
  ny: {
    base: ['#24564A', '#16302F', '#0E201F'],
    outline: '#081512',
    wire: '#4A3A28',
    layers: [
      { items: [sprig], step: 12, size: [10, 13], off: [-1, 3], orient: 'any' },
      { items: [bulb('#FF6B4A'), bulb('#F4C06A'), bulb('#3FD0BD'), bulb('#B4A8F5')], step: 22, size: [8, 9.5], off: [-1, 1], orient: 'out' },
    ],
  },
};
