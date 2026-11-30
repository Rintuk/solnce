'use client';

import { useState } from 'react';
import type { HostStats } from '@solnce/types';
import { formatNumber, plural } from '@solnce/api-client';

/**
 * Одна серия — просмотры объявлений. Запросы на бронь — в подсказке и таблице (без второй оси).
 * Цвет #00A896 даёт 2,98:1 к белому, поэтому есть вид «Таблицей».
 */
export function ViewsChart({ data }: { data: HostStats['chart'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const W = 640;
  const H = 240;
  const pad = { l: 48, r: 12, t: 16, b: 32 };
  const max = Math.max(1, ...data.map((d) => d.views)) * 1.12;
  const nice = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / nice) * nice;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * top));
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const step = innerW / data.length;
  const barW = Math.min(44, step * 0.5);
  const y = (v: number) => pad.t + innerH - (v / top) * innerH;
  const short = (v: number) => (v >= 10_000 ? `${Math.round(v / 1000)} тыс` : formatNumber(v));
  const req = (n: number) => `${n} ${plural(n, ['запрос', 'запроса', 'запросов'])}`;

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">Просмотры объявлений</h2>
          <p className="text-sm text-muted">Наведите на столбец, чтобы увидеть просмотры и запросы</p>
        </div>
        <button type="button" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable} className="h-10 rounded-full border border-line px-4 text-sm font-semibold hover:border-muted">
          {asTable ? 'Графиком' : 'Таблицей'}
        </button>
      </div>

      {asTable ? (
        <table className="mt-4 w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="py-2 font-medium">Период</th>
              <th className="py-2 text-right font-medium">Просмотры</th>
              <th className="py-2 text-right font-medium">Запросы</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label} className="border-b border-line/60">
                <td className="py-2">{d.label}</td>
                <td className="py-2 text-right font-semibold tabular-nums">{formatNumber(d.views)}</td>
                <td className="py-2 text-right tabular-nums">{d.requests}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative mt-4">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Столбчатая диаграмма просмотров по периодам">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#E6DFD3" strokeWidth="1" />
                <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#5C7276">
                  {short(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = pad.l + step * i + step / 2;
              const h = Math.max(4, y(0) - y(d.views));
              const x = cx - barW / 2;
              const yTop = y(0) - h;
              const r = 4;
              const path = `M${x} ${y(0)} V${yTop + r} Q${x} ${yTop} ${x + r} ${yTop} H${x + barW - r} Q${x + barW} ${yTop} ${x + barW} ${yTop + r} V${y(0)} Z`;
              const on = hover === i;
              return (
                <g key={d.label}>
                  <path d={path} fill="#00A896" opacity={hover == null || on ? 1 : 0.55} />
                  <text x={cx} y={H - 10} textAnchor="middle" fontSize="12" fill="#0A2F35">
                    {d.label}
                  </text>
                  {/* Зона наведения шире столбца */}
                  <rect
                    x={pad.l + step * i}
                    y={pad.t}
                    width={step}
                    height={innerH}
                    fill="transparent"
                    tabIndex={0}
                    aria-label={`${d.label}: ${formatNumber(d.views)} просмотров, ${req(d.requests)}`}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    onClick={() => setHover(i)}
                    style={{ outline: 'none', cursor: 'pointer' }}
                  />
                </g>
              );
            })}
          </svg>
          {hover != null && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-xl bg-ink px-3 py-2 text-center text-xs text-white shadow-lg"
              style={{ left: `${((pad.l + step * hover + step / 2) / W) * 100}%`, top: `${(y(data[hover].views) / H) * 100}%`, marginTop: -8 }}
            >
              <p className="text-sm font-bold">{formatNumber(data[hover].views)} просмотров</p>
              <p className="text-white/80">
                {data[hover].label} · {req(data[hover].requests)}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
