/**
 * 12 коробок для «подарка на шариках». Каждый раз выбирается случайная.
 * Цвета подобраны так, чтобы коробка читалась на светлом фоне сайта.
 */
export type BoxPattern = 'none' | 'dots' | 'stripes' | 'waves' | 'stars' | 'checks' | 'confetti' | 'zigzag';

export interface GiftBox {
  name: string;
  /** корпус: светлее → темнее */
  body: [string, string];
  /** крышка: светлее → темнее */
  lid: [string, string];
  /** обводка коробки */
  edge: string;
  /** лента: тёмная, светлая (блик) */
  ribbon: [string, string];
  /** бант: заливка, обводка */
  bow: [string, string];
  pattern: BoxPattern;
  /** цвет узора и его прозрачность */
  ink?: string;
  alpha?: number;
}

export const GIFT_BOXES: GiftBox[] = [
  { name: 'Крафт', body: ['#EBD39A', '#CFAE68'], lid: ['#F3DFAE', '#DCBF7E'], edge: '#7A5A22', ribbon: ['#E9502E', '#FF7A5C'], bow: ['#FF6B4A', '#C2410C'], pattern: 'none' },
  { name: 'Крафт в горошек', body: ['#E6C98A', '#C9A35A'], lid: ['#EFD69F', '#D6B571'], edge: '#7A5A22', ribbon: ['#00796B', '#1FB3A3'], bow: ['#00A896', '#00635A'], pattern: 'dots', ink: '#FFFFFF', alpha: 0.75 },
  { name: 'Бирюзовая', body: ['#1FB3A3', '#00796B'], lid: ['#3CC4B4', '#0B8D7E'], edge: '#004D45', ribbon: ['#D9952A', '#F7C766'], bow: ['#F2B544', '#B7791F'], pattern: 'none' },
  { name: 'Бирюзовая с волнами', body: ['#22B5A5', '#007E70'], lid: ['#41C6B6', '#0F907F'], edge: '#004D45', ribbon: ['#E9502E', '#FF7A5C'], bow: ['#FF6B4A', '#C2410C'], pattern: 'waves', ink: '#E3F5F2', alpha: 0.55 },
  { name: 'Коралловая в горошек', body: ['#FF7A5C', '#E9502E'], lid: ['#FF8F74', '#F0613F'], edge: '#A8321A', ribbon: ['#00796B', '#1FB3A3'], bow: ['#00A896', '#00635A'], pattern: 'dots', ink: '#FFFFFF', alpha: 0.7 },
  { name: 'Ночная со звёздами', body: ['#16454D', '#0A2F35'], lid: ['#1F555E', '#103A41'], edge: '#04191C', ribbon: ['#D9952A', '#F7C766'], bow: ['#F2B544', '#B7791F'], pattern: 'stars', ink: '#F7C766', alpha: 0.9 },
  { name: 'Золотая в полоску', body: ['#F7C766', '#D9952A'], lid: ['#FAD47F', '#E2A43B'], edge: '#8A5A12', ribbon: ['#E9502E', '#FF7A5C'], bow: ['#FF6B4A', '#C2410C'], pattern: 'stripes', ink: '#FFFFFF', alpha: 0.45 },
  { name: 'Мятная', body: ['#8EDCCD', '#4FBFAD'], lid: ['#A6E5D9', '#62C9B8'], edge: '#2C7F72', ribbon: ['#E9502E', '#FF7A5C'], bow: ['#FF6B4A', '#C2410C'], pattern: 'none' },
  { name: 'Терракотовая в клетку', body: ['#E08A5C', '#B85B2E'], lid: ['#E99B70', '#C66A3B'], edge: '#7A3815', ribbon: ['#F4EEE1', '#FFFFFF'], bow: ['#FAF7F2', '#B85B2E'], pattern: 'checks', ink: '#FFFFFF', alpha: 0.22 },
  { name: 'Лавандовая с конфетти', body: ['#A595D6', '#7563B5'], lid: ['#B5A7DE', '#8574C2'], edge: '#463783', ribbon: ['#D9952A', '#F7C766'], bow: ['#F2B544', '#B7791F'], pattern: 'confetti' },
  { name: 'Праздничная красная', body: ['#E2464F', '#B0262F'], lid: ['#EA5B63', '#C2333B'], edge: '#6E1218', ribbon: ['#D9952A', '#F7C766'], bow: ['#F2B544', '#B7791F'], pattern: 'dots', ink: '#F7C766', alpha: 0.85 },
  { name: 'Песочная с зигзагом', body: ['#E9D8A6', '#CDB47A'], lid: ['#F0E2B8', '#D8C08A'], edge: '#7A6430', ribbon: ['#00796B', '#1FB3A3'], bow: ['#00A896', '#00635A'], pattern: 'zigzag', ink: '#00796B', alpha: 0.5 },
];

export const randomBox = () => Math.floor(Math.random() * GIFT_BOXES.length);

/** Узор коробки (SVG <pattern>) */
export function BoxPatternDef({ id, box }: { id: string; box: GiftBox }) {
  const c = box.ink ?? '#FFFFFF';
  const a = box.alpha ?? 0.6;
  switch (box.pattern) {
    case 'dots':
      return (
        <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="2.6" fill={c} opacity={a} />
          <circle cx="12" cy="12" r="2.6" fill={c} opacity={a} />
        </pattern>
      );
    case 'stripes':
      return (
        <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="14" fill={c} opacity={a} />
        </pattern>
      );
    case 'waves':
      return (
        <pattern id={id} width="24" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 6 Q 6 1, 12 6 T 24 6" fill="none" stroke={c} strokeWidth="2" opacity={a} />
        </pattern>
      );
    case 'stars':
      return (
        <pattern id={id} width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M6 2 L7.4 5 L10.5 5.3 L8.1 7.3 L8.9 10.4 L6 8.7 L3.1 10.4 L3.9 7.3 L1.5 5.3 L4.6 5 Z" fill={c} opacity={a} />
          <circle cx="18" cy="16" r="1.4" fill={c} opacity={a} />
          <circle cx="15" cy="5" r="0.9" fill={c} opacity={a * 0.8} />
        </pattern>
      );
    case 'checks':
      return (
        <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="8" height="16" fill={c} opacity={a} />
          <rect width="16" height="8" fill={c} opacity={a} />
        </pattern>
      );
    case 'confetti':
      return (
        <pattern id={id} width="30" height="30" patternUnits="userSpaceOnUse">
          <rect x="3" y="4" width="6" height="2.6" rx="1" fill="#F7C766" transform="rotate(25 6 5)" />
          <rect x="18" y="8" width="6" height="2.6" rx="1" fill="#FFFFFF" transform="rotate(-30 21 9)" />
          <rect x="9" y="20" width="6" height="2.6" rx="1" fill="#2EC4B6" transform="rotate(60 12 21)" />
          <circle cx="24" cy="24" r="1.8" fill="#FF8F74" />
          <circle cx="5" cy="15" r="1.4" fill="#FFFFFF" />
        </pattern>
      );
    case 'zigzag':
      return (
        <pattern id={id} width="16" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 8 L4 4 L8 8 L12 4 L16 8" fill="none" stroke={c} strokeWidth="1.8" strokeLinejoin="round" opacity={a} />
        </pattern>
      );
    default:
      return null;
  }
}

/** Коробка с бантом (в координатах подарка 200×340: корпус y 250–332, крышка y 232–256). uid — для уникальных id градиентов */
export function BoxArt({ bx, uid, open = false }: { bx: GiftBox; uid: string; open?: boolean }) {
  const patterned = bx.pattern !== 'none';
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-box`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={bx.body[0]} />
          <stop offset="1" stopColor={bx.body[1]} />
        </linearGradient>
        <linearGradient id={`${uid}-lid`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={bx.lid[0]} />
          <stop offset="1" stopColor={bx.lid[1]} />
        </linearGradient>
        <linearGradient id={`${uid}-ribbon`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={bx.ribbon[0]} />
          <stop offset="0.5" stopColor={bx.ribbon[1]} />
          <stop offset="1" stopColor={bx.ribbon[0]} />
        </linearGradient>
        {/* блик и тень — объём */}
        <linearGradient id={`${uid}-shine`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.8" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.12" />
        </linearGradient>
        <BoxPatternDef id={`${uid}-pat`} box={bx} />
      </defs>
      <g className={open ? 'gift-shake' : ''} style={{ transformOrigin: '100px 300px' }}>
        <rect x="46" y="250" width="108" height="82" rx="8" fill={`url(#${uid}-box)`} />
        {patterned && <rect x="46" y="250" width="108" height="82" rx="8" fill={`url(#${uid}-pat)`} />}
        <rect x="46" y="250" width="108" height="82" rx="8" fill={`url(#${uid}-shine)`} stroke={bx.edge} strokeOpacity="0.5" strokeWidth="1.5" />
        <rect x="91" y="250" width="18" height="82" fill={`url(#${uid}-ribbon)`} />
        <rect x="46" y="282" width="108" height="14" fill={`url(#${uid}-ribbon)`} opacity="0.92" />
        <g className={open ? 'gift-lid' : ''} style={{ transformOrigin: '100px 240px' }}>
          <rect x="39" y="232" width="122" height="24" rx="6" fill={`url(#${uid}-lid)`} />
          {patterned && <rect x="39" y="232" width="122" height="24" rx="6" fill={`url(#${uid}-pat)`} />}
          <rect x="39" y="232" width="122" height="24" rx="6" fill={`url(#${uid}-shine)`} stroke={bx.edge} strokeOpacity="0.5" strokeWidth="1.5" />
          <rect x="39" y="252" width="122" height="4" fill={bx.edge} opacity="0.22" />
          <rect x="91" y="232" width="18" height="24" fill={`url(#${uid}-ribbon)`} />
          {/* бант */}
          <path d="M100 230 C 80 206, 62 214, 70 228 C 74 236, 90 234, 100 230 Z" fill={bx.bow[0]} stroke={bx.bow[1]} strokeWidth="1.5" />
          <path d="M100 230 C 120 206, 138 214, 130 228 C 126 236, 110 234, 100 230 Z" fill={bx.bow[0]} stroke={bx.bow[1]} strokeWidth="1.5" />
          <path d="M96 232 L88 250 M104 232 L112 250" stroke={bx.ribbon[0]} strokeWidth="5" strokeLinecap="round" />
          <circle cx="100" cy="230" r="7" fill={bx.ribbon[0]} stroke={bx.bow[1]} strokeWidth="1" />
        </g>
      </g>
    </>
  );
}
