'use client';

import qrcode from 'qrcode-generator';
import { useMemo } from 'react';

/** QR-код в SVG (уровень коррекции M, поле 2 модуля). Цвета фиксированные — камера читает тёмное на светлом в любой теме */
export function QrCode({ value, size = 232, label = 'QR-код купона' }: { value: string; size?: number; label?: string }) {
  const { n, path } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
    return { n: count + 4, path: d };
  }, [value]);
  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" className="block">
      <rect width={n} height={n} fill="#FFFFFF" />
      <path d={path} fill="#0A2F35" />
    </svg>
  );
}
