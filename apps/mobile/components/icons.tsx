/**
 * Иконки на react-native-svg.
 * Двухцветные повторяют SVG из packages/design-tokens/icons (контур #0A2F35 + заливки).
 * Линейные — простые служебные иконки в том же стиле (stroke 1.8, скругления).
 */
import type { ReactNode } from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { colors } from '@/constants/theme';

export type IconProps = {
  size?: number;
  color?: string;
  strokeWidth?: number;
};

export type TwoToneProps = {
  size?: number;
  /** Монохромный режим: все контуры одним цветом, без заливок (для неактивных табов) */
  mono?: string;
};

const INK = colors.deepInk;
const TEAL = colors.oceanTeal;
const CORAL = colors.sunsetCoral;
const SAND = colors.warmSand;

function TwoTone({ size = 24, mono, sw = 1.8, children }: TwoToneProps & { sw?: number; children: (c: Palette) => ReactNode }) {
  const c: Palette = mono
    ? { ink: mono, teal: mono, coral: 'none', sand: 'none', fillOpacity: 0 }
    : { ink: INK, teal: TEAL, coral: CORAL, sand: SAND, fillOpacity: 1 };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c.ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      {children(c)}
    </Svg>
  );
}

type Palette = { ink: string; teal: string; coral: string; sand: string; fillOpacity: number };

/* ---------- Двухцветные (из дизайн-токенов) ---------- */

export function BeachfrontIcon(p: TwoToneProps) {
  return (
    <TwoTone {...p}>
      {(c) => (
        <>
          <Circle cx={17} cy={6} r={3} fill={c.coral} />
          <Path d="M8 20c0-6 2-11 5-14" />
          <Path d="M13 6c-3-1-6 0-7 2m7-2c2-2 5-1 6 1m-6-1c-1 2-1 4 0 6" stroke={c.teal} />
          <Path d="M2 20c4-2 8-2 12 0s6 2 8 0" stroke={c.teal} />
        </>
      )}
    </TwoTone>
  );
}

export function BungalowIcon(p: TwoToneProps) {
  return (
    <TwoTone {...p}>
      {(c) => (
        <>
          <Path d="M2 12C6 6 18 6 22 12H2Z" fill={c.sand} />
          <Path d="M6 12v7h12v-7" />
          <Path d="M3 19h18" stroke={c.teal} strokeWidth={2.2} />
          <Path d="M2 22q5-2 10 0t10 0" stroke={c.teal} />
        </>
      )}
    </TwoTone>
  );
}

/** «Дома на воде» — бунгало на сваях (вариант иконки бунгало) */
export function OverwaterIcon(p: TwoToneProps) {
  return (
    <TwoTone {...p}>
      {(c) => (
        <>
          <Path d="M3 10C7 4.5 17 4.5 21 10H3Z" fill={c.sand} />
          <Path d="M6 10v5h12v-5" />
          <Path d="M8 15v4M16 15v4" />
          <Path d="M2 19q5-2 10 0t10 0" stroke={c.teal} />
          <Path d="M2 22q5-2 10 0t10 0" stroke={c.teal} />
        </>
      )}
    </TwoTone>
  );
}

export function VillaIcon(p: TwoToneProps) {
  return (
    <TwoTone {...p}>
      {(c) => (
        <>
          <Path d="M3 11L12 3l9 8" fill={c.coral} fillOpacity={0.25 * c.fillOpacity} />
          <Path d="M5 10v10h14V10" />
          <Rect x={9} y={14} width={6} height={6} fill={c.teal} fillOpacity={0.3 * c.fillOpacity} />
          <Path d="M2 20h20" />
        </>
      )}
    </TwoTone>
  );
}

export function SurfIcon(p: TwoToneProps) {
  return (
    <TwoTone {...p}>
      {(c) => (
        <>
          <Path d="M18 3C12 3 5 10 5 18c0 1 1 1 2 1 8 0 15-7 15-13 0-2-2-3-4-3z" fill={c.coral} fillOpacity={0.3 * c.fillOpacity} />
          <Path d="M6 18L19 5" />
          <Path d="M2 21c4-2 8-2 12 0s6 2 8 0" stroke={c.teal} />
        </>
      )}
    </TwoTone>
  );
}

export function PoolIcon(p: TwoToneProps) {
  return (
    <TwoTone {...p}>
      {(c) => (
        <>
          <Path d="M8 4v11m8-11v11M8 8h8M8 12h8" />
          <Path d="M2 17c2.5-1.5 4.5-1.5 7 0s4.5 1.5 7 0 4.5-1.5 6 0" stroke={c.teal} strokeWidth={2} />
          <Path d="M2 21c2.5-1.5 4.5-1.5 7 0s4.5 1.5 7 0 4.5-1.5 6 0" stroke={c.teal} strokeWidth={2} />
        </>
      )}
    </TwoTone>
  );
}

export function HeartToneIcon(p: TwoToneProps) {
  return (
    <TwoTone {...p}>
      {(c) => (
        <Path
          d="M12 20.5s-7.5-4.8-9.2-9.4C1.5 7.5 4.2 4.5 7.5 4.5c2 0 3.6 1 4.5 2.5.9-1.5 2.5-2.5 4.5-2.5 3.3 0 6 3 4.7 6.6-1.7 4.6-9.2 9.4-9.2 9.4z"
          fill={c.coral}
          fillOpacity={0.2 * c.fillOpacity}
        />
      )}
    </TwoTone>
  );
}

export function SearchToneIcon(p: TwoToneProps) {
  return (
    <TwoTone {...p} sw={2}>
      {(c) => (
        <>
          <Circle cx={11} cy={11} r={7} fill={c.sand} fillOpacity={0.35 * c.fillOpacity} />
          <Line x1={20} y1={20} x2={16.35} y2={16.35} />
        </>
      )}
    </TwoTone>
  );
}

export function ChatToneIcon(p: TwoToneProps) {
  return (
    <TwoTone {...p}>
      {(c) => (
        <>
          <Path d="M4 5h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8l-4 3V7a2 2 0 0 1 2-2z" fill={c.teal} fillOpacity={0.2 * c.fillOpacity} />
          <Line x1={8} y1={10} x2={16} y2={10} />
          <Line x1={8} y1={14} x2={13} y2={14} />
        </>
      )}
    </TwoTone>
  );
}

export function ProfileToneIcon(p: TwoToneProps) {
  return (
    <TwoTone {...p}>
      {(c) => (
        <>
          <Circle cx={12} cy={8} r={4} fill={c.sand} />
          <Path d="M5 20c0-3.8 3.1-6.5 7-6.5s7 2.7 7 6.5" />
        </>
      )}
    </TwoTone>
  );
}

export function AnalyticsIcon(p: TwoToneProps) {
  return (
    <TwoTone {...p}>
      {(c) => (
        <>
          <Rect x={4} y={13} width={3.5} height={7} rx={1} fill={c.teal} />
          <Rect x={10.25} y={9} width={3.5} height={11} rx={1} fill={c.coral} />
          <Rect x={16.5} y={5} width={3.5} height={15} rx={1} fill={c.sand} />
          <Line x1={2} y1={20} x2={22} y2={20} />
        </>
      )}
    </TwoTone>
  );
}

/** Чемодан для таба «Поездки» */
export function SuitcaseToneIcon(p: TwoToneProps) {
  return (
    <TwoTone {...p}>
      {(c) => (
        <>
          <Rect x={3} y={7} width={18} height={13} rx={2.5} fill={c.sand} fillOpacity={0.6 * c.fillOpacity} />
          <Path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2" />
          <Path d="M3 12.5h18" stroke={c.teal} />
        </>
      )}
    </TwoTone>
  );
}

/* ---------- Линейные служебные ---------- */

function Line24({ size = 22, color = INK, strokeWidth = 1.8, children }: IconProps & { children: ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </Svg>
  );
}

export const BackIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M15 18l-6-6 6-6" />
  </Line24>
);
export const ChevronRightIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M9 6l6 6-6 6" />
  </Line24>
);
export const ChevronDownIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M6 9l6 6 6-6" />
  </Line24>
);
export const CloseIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M6 6l12 12M18 6L6 18" />
  </Line24>
);
export const HeartIcon = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Svg width={p.size ?? 22} height={p.size ?? 22} viewBox="0 0 24 24" fill={filled ? CORAL : 'none'} stroke={filled ? CORAL : p.color ?? INK} strokeWidth={p.strokeWidth ?? 1.9} strokeLinejoin="round">
    <Path d="M12 20.5s-7.5-4.8-9.2-9.4C1.5 7.5 4.2 4.5 7.5 4.5c2 0 3.6 1 4.5 2.5.9-1.5 2.5-2.5 4.5-2.5 3.3 0 6 3 4.7 6.6-1.7 4.6-9.2 9.4-9.2 9.4z" />
  </Svg>
);
export const StarIcon = ({ size = 14, color = '#F2A93B' }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z" />
  </Svg>
);
export const SendIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M21 3L10 14" />
    <Path d="M21 3l-7 18-4-7-7-4z" />
  </Line24>
);
export const FilterIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
    <Circle cx={16} cy={6} r={2} />
    <Circle cx={10} cy={12} r={2} />
    <Circle cx={18} cy={18} r={2} />
  </Line24>
);
export const MapIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M9 4L3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5z" />
    <Path d="M9 4v13.5M15 6.5V20" />
  </Line24>
);
export const ListIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M9 6h11M9 12h11M9 18h11" />
    <Circle cx={4.5} cy={6} r={1} />
    <Circle cx={4.5} cy={12} r={1} />
    <Circle cx={4.5} cy={18} r={1} />
  </Line24>
);
export const PinIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
    <Circle cx={12} cy={10} r={2.3} />
  </Line24>
);
export const WifiIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0" />
    <Circle cx={12} cy={19.3} r={0.8} />
  </Line24>
);
export const CopyIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Rect x={8} y={8} width={12} height={12} rx={2} />
    <Path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
  </Line24>
);
export const PhoneIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M5 3h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 5.1 5.1l1.4-2.3L19 13.5V17a2 2 0 0 1-2 2A15 15 0 0 1 3 5a2 2 0 0 1 2-2z" />
  </Line24>
);
export const RouteIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Circle cx={6} cy={19} r={2} />
    <Circle cx={18} cy={5} r={2} />
    <Path d="M8 19h8.5a3.5 3.5 0 0 0 0-7h-9a3.5 3.5 0 0 1 0-7H16" />
  </Line24>
);
export const HomeIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M3 11l9-7.5 9 7.5" />
    <Path d="M5.5 9.5V20h13V9.5" />
    <Path d="M10 20v-5h4v5" />
  </Line24>
);
export const CalendarIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Rect x={3.5} y={5} width={17} height={15.5} rx={2.5} />
    <Path d="M3.5 10h17M8 3v4M16 3v4" />
  </Line24>
);
export const UsersIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Circle cx={9} cy={8} r={3.5} />
    <Path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
    <Path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3c2.1.7 3.5 2.8 3.5 5.7" />
  </Line24>
);
export const PlusIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M12 5v14M5 12h14" />
  </Line24>
);
export const MinusIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M5 12h14" />
  </Line24>
);
export const CheckIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M5 12.5l4.5 4.5L19 7.5" />
  </Line24>
);
export const PaperclipIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M20.5 11.5l-8.2 8.2a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" />
  </Line24>
);
export const FileIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <Path d="M14 3v5h5M9 13h6M9 17h4" />
  </Line24>
);
export const TranslateIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M3 5h9M7.5 3v2M5 5c.5 3 2.5 5.5 5.5 7M10 5c-.6 3.4-3 6.5-6.5 8" />
    <Path d="M13 21l4-10 4 10M14.5 17.5h5" />
  </Line24>
);
export const GiftIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Rect x={3.5} y={8} width={17} height={4} rx={1} />
    <Path d="M5 12v8h14v-8M12 8v12" />
    <Path d="M12 8c-1.5-3.5-5.5-4-5.5-1.5S10 8 12 8zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 8 12 8z" />
  </Line24>
);
export const CardIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Rect x={2.5} y={5} width={19} height={14} rx={2.5} />
    <Path d="M2.5 10h19M6.5 15h4" />
  </Line24>
);
export const LifebuoyIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Circle cx={12} cy={12} r={9} />
    <Circle cx={12} cy={12} r={3.8} />
    <Path d="M5.6 5.6l3.7 3.7M14.7 14.7l3.7 3.7M18.4 5.6l-3.7 3.7M9.3 14.7l-3.7 3.7" />
  </Line24>
);
export const GlobeIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Circle cx={12} cy={12} r={9} />
    <Path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
  </Line24>
);
export const BellIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
    <Path d="M10 20.5a2 2 0 0 0 4 0" />
  </Line24>
);
export const ShareIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M12 15V3.5M8 7.5l4-4 4 4" />
    <Path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </Line24>
);
export const SparkleIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
    <Path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />
  </Line24>
);
export const ShieldIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.4-7.5 9.5-4.3-1.1-7.5-4.9-7.5-9.5V6z" />
    <Path d="M8.8 12l2.2 2.2 4.2-4.4" />
  </Line24>
);
export const ClockIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Circle cx={12} cy={12} r={9} />
    <Path d="M12 7v5l3.5 2" />
  </Line24>
);
export const BedIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M3 18V6M3 14h18v4M21 14v-2.5A2.5 2.5 0 0 0 18.5 9H11v5" />
    <Circle cx={7} cy={11} r={1.8} />
  </Line24>
);
export const BathIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z" />
    <Path d="M6 12V5.5A2.5 2.5 0 0 1 10.5 4M7 19l-1 2M17 19l1 2" />
  </Line24>
);
export const AreaIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Rect x={4} y={4} width={16} height={16} rx={2} />
    <Path d="M4 9h3M4 14h3M9 4v3M14 4v3" />
  </Line24>
);
export const SnowflakeIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6" />
    <Path d="M9.5 4L12 6.5 14.5 4M9.5 20l2.5-2.5 2.5 2.5" />
  </Line24>
);
export const ShowerIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M5 21V7a4 4 0 0 1 8 0v1" />
    <Path d="M9 11a4 4 0 0 1 8 0z" />
    <Path d="M10.5 14v1M13 15.5v1M15.5 14v1M12 18v1M14.5 18.5v1" />
  </Line24>
);
export const PlaneIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M10.5 13.5L3 11l1.5-1.5 8 .5 4.5-4.5a2.1 2.1 0 0 1 3 3L15.5 13l.5 8L14.5 22.5 12 15l-3 3v2.5L7.5 22l-1-3.5L3 17.5 4.5 16H7z" />
  </Line24>
);
export const UtensilsIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M6 3v7a2 2 0 0 0 2 2v9M10 3v7a2 2 0 0 1-2 2M8 3v5" />
    <Path d="M17 21V3c-2.5 1.5-3.5 4-3.5 7.5V13H17" />
  </Line24>
);
export const CarIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M4 16v-4l2-5h12l2 5v4M4 16h16v2.5M4 16v2.5M3 11h18" />
    <Circle cx={7.5} cy={14} r={0.6} />
    <Circle cx={16.5} cy={14} r={0.6} />
  </Line24>
);
export const SailboatIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M12 3v13M12 4l7 11h-7M11 6L5 15h6" />
    <Path d="M3 18h18l-2 3H5z" />
  </Line24>
);
export const LeafIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z" />
    <Path d="M5 19l8-8" />
  </Line24>
);
export const MaskIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M3 9.5a2.5 2.5 0 0 1 2.5-2.5h13A2.5 2.5 0 0 1 21 9.5V12a3 3 0 0 1-3 3h-2.5L13 13h-2l-2.5 2H6a3 3 0 0 1-3-3z" />
    <Path d="M2 19c3-1.5 6-1.5 10 0s7 1.5 10 0" />
  </Line24>
);
export const CubeIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z" />
    <Path d="M4 7.4l8 4.6 8-4.6M12 12v9.2" />
  </Line24>
);
export const EyeIcon = ({ off, ...p }: IconProps & { off?: boolean }) => (
  <Line24 {...p}>
    <Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <Circle cx={12} cy={12} r={3} />
    {off ? <Path d="M4 4l16 16" /> : null}
  </Line24>
);
export const SettingsIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Circle cx={12} cy={12} r={3} />
    <Path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
  </Line24>
);
export const LogoutIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
    <Path d="M10 16l-4-4 4-4M6 12h10" />
  </Line24>
);
export const MailIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Rect x={3} y={5} width={18} height={14} rx={2.5} />
    <Path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
  </Line24>
);
export const FlameIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M12 21.5c-4 0-7-2.7-7-6.5 0-4.5 4-6.5 4.5-11 3 1.5 4.5 4 4.5 6.5 1-.8 1.6-2 1.8-3 2 1.8 3.2 4.3 3.2 7.5 0 3.8-3 6.5-7 6.5z" />
  </Line24>
);
export const TrendUpIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M3 17l6-6 4 4 8-8M15 7h6v6" />
  </Line24>
);
export const PlayIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Path d="M7 4.5v15l12-7.5z" />
  </Line24>
);
export const InfoIcon = (p: IconProps) => (
  <Line24 {...p}>
    <Circle cx={12} cy={12} r={9} />
    <Path d="M12 11v5.5M12 7.6v.2" />
  </Line24>
);

/* ---------- Логотипы входа ---------- */

export const AppleLogo = ({ size = 22, color = INK }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Path d="M16.4 12.6c0-2.5 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.8-1.7 0-3.3 1-4.1 2.5-1.8 3.1-.5 7.6 1.3 10.1.9 1.2 1.9 2.6 3.2 2.5 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.2 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.9-1.1-3-4.1zM13.9 5.1c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.1.1 2.3-.6 3-1.5z" />
  </Svg>
);

export const GoogleLogo = ({ size = 22 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" />
    <Path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" />
    <Path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1A10 10 0 0 0 2 12c0 1.6.4 3.1 1.1 4.6z" />
    <Path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.3 3-4.1 5.6-4.1z" />
  </Svg>
);

export const TelegramLogo = ({ size = 22 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Circle cx={12} cy={12} r={10} fill="#2AABEE" />
    <Path fill="#FFFFFF" d="M6.6 11.7l9.3-3.6c.4-.2.9.1.7.8l-1.6 7.5c-.1.5-.4.7-.9.4l-2.4-1.8-1.2 1.1c-.1.1-.3.2-.5.2l.2-2.5 4.5-4.1c.2-.2 0-.3-.3-.1l-5.6 3.5-2.4-.7c-.5-.2-.5-.5.2-.7z" />
  </Svg>
);
