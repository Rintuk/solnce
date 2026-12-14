'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { asset } from '@/lib/routes';

/** Значки панели (нарисованы в Gemini): светлая и ночная версии */
export type AdmIcon = 'overview' | 'visitors' | 'search' | 'booking' | 'listing' | 'user' | 'ads' | 'gift' | 'funnel' | 'globe' | 'devices' | 'pulse' | 'support';

export function AdmIco({ name, size = 28, className = '' }: { name: AdmIcon; size?: number; className?: string }) {
  return (
    <span className={`relative inline-block shrink-0 ${className}`} style={{ width: size, height: size }} aria-hidden="true">
      <img src={asset(`/admin/${name}-light.webp`)} alt="" width={size} height={size} className="absolute inset-0 h-full w-full dark:hidden" />
      <img src={asset(`/admin/${name}-dark.webp`)} alt="" width={size} height={size} className="absolute inset-0 hidden h-full w-full dark:block" />
    </span>
  );
}

/** Плашка-значок: мягкий фиолетовый квадрат, в ночной теме со свечением */
export function IcoTile({ name, size = 'md' }: { name: AdmIcon; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-9 w-9 rounded-xl' : 'h-11 w-11 rounded-2xl';
  return (
    <span className={`flex shrink-0 items-center justify-center bg-[var(--adm-soft)] shadow-[var(--adm-glow)] ${box}`}>
      <AdmIco name={name} size={size === 'sm' ? 22 : 28} />
    </span>
  );
}

export const fmt = (n: number | null | undefined) => (n == null ? '—' : Math.round(n).toLocaleString('ru-RU'));
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);

export function Card({ title, icon, action, children, className = '' }: { title?: string; icon?: AdmIcon; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`adm-card min-w-0 p-4 md:p-5 ${className}`}>
      {title && (
        <div className="mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-2">
          {icon && <IcoTile name={icon} size="sm" />}
          <h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold">{title}</h2>
          {action && <div className="no-scrollbar max-w-full overflow-x-auto">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Изменение к прошлому периоду: зелёным рост, красным падение */
export function Delta({ cur, prev, invert = false }: { cur: number; prev: number; invert?: boolean }) {
  if (!prev) return <span className="text-xs font-semibold text-[var(--adm-muted)]">{cur ? 'новое' : '—'}</span>;
  const d = Math.round(((cur - prev) / prev) * 1000) / 10;
  const good = invert ? d < 0 : d >= 0;
  return (
    <span className={`text-xs font-semibold ${good ? 'text-[var(--adm-good)]' : 'text-[var(--adm-bad)]'}`}>
      {d >= 0 ? '+' : ''}
      {d.toLocaleString('ru-RU')}%
    </span>
  );
}

export function Kpi({ icon, label, value, prev, days, hint }: { icon: AdmIcon; label: string; value: number; prev: number; days: number; hint?: string }) {
  return (
    <div className="adm-card relative flex min-w-0 items-start gap-3 p-3.5 md:p-4">
      <div className="min-w-0 flex-1">
        <p className="truncate pr-9 text-[13px] text-[var(--adm-muted)] md:pr-0">{label}</p>
        <p className="mt-1 text-[22px] font-bold leading-none tabular-nums md:text-[28px]">{fmt(value)}</p>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-1.5 text-xs text-[var(--adm-muted)]">
          <Delta cur={value} prev={prev} />
          <span>{hint ?? `к прошлым ${days} дн.`}</span>
        </p>
      </div>
      <span className="absolute right-3 top-3 md:static">
        <IcoTile name={icon} size="sm" />
      </span>
    </div>
  );
}

/** Переключатель-«пилюли» */
export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full border border-[var(--adm-line)] bg-[var(--adm-card)] p-1">
      {options.map((o) => (
        <button
          key={String(o.id)}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`h-8 rounded-full px-3 text-[13px] font-semibold transition ${value === o.id ? 'adm-grad text-[#fff] shadow-[var(--adm-glow)]' : 'text-[var(--adm-muted)] hover:text-[var(--adm-ink)]'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const shortDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');

/** Линия по дням с заливкой и подсказкой под курсором */
export function LineChart({ points, label }: { points: { day: string; value: number }[]; label: string }) {
  const gid = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  // рисуем в настоящую ширину блока, чтобы подписи не мельчали на телефоне
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(260, Math.round(el.clientWidth))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 220;
  const P = { l: 36, r: 12, t: 14, b: 26 };
  const max = Math.max(1, ...points.map((p) => p.value));
  // ровные деления: шаг 1/2/5 × 10^n, четыре шага
  const step = (() => {
    const raw = max / 4;
    const m = Math.pow(10, Math.floor(Math.log10(raw)));
    return ([1, 2, 5, 10].find((k) => k * m >= raw) ?? 10) * m;
  })();
  const nice = step * 4;
  const x = (i: number) => P.l + (i / Math.max(1, points.length - 1)) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - (v / nice) * (H - P.t - P.b);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const area = `${line}L${x(points.length - 1)},${H - P.b}L${x(0)},${H - P.b}Z`;
  const ticks = [0, 1, 2, 3, 4].map((k) => k * step);
  const every = Math.ceil(points.length / Math.max(3, Math.floor(W / 100)));
  const h = hover != null ? points[hover] : null;

  return (
    <div ref={box} className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-[220px] w-full touch-none select-none"
        role="img"
        aria-label={`${label}: от ${fmt(Math.min(...points.map((p) => p.value)))} до ${fmt(max)} в день`}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((px - P.l) / (W - P.l - P.r)) * (points.length - 1));
          setHover(Math.max(0, Math.min(points.length - 1, i)));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`l${gid}`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--adm-violet)" />
            <stop offset="1" stopColor="var(--adm-blue)" />
          </linearGradient>
          <linearGradient id={`a${gid}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--adm-violet)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--adm-violet)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="var(--adm-line)" strokeDasharray={t ? '3 4' : undefined} />
            <text x={P.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--adm-muted)">
              {t >= 1000 ? `${Math.round(t / 100) / 10}k` : t}
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          i % every === 0 || i === points.length - 1 ? (
            <text key={p.day} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} fontSize="11" fill="var(--adm-muted)">
              {shortDay(p.day)}
            </text>
          ) : null,
        )}
        <path d={area} fill={`url(#a${gid})`} />
        <path d={line} fill="none" stroke={`url(#l${gid})`} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {h && (
          <>
            <line x1={x(hover!)} x2={x(hover!)} y1={P.t} y2={H - P.b} stroke="var(--adm-muted)" strokeOpacity="0.4" strokeDasharray="3 3" />
            <circle cx={x(hover!)} cy={y(h.value)} r="5" fill="var(--adm-card)" stroke="var(--adm-blue)" strokeWidth="2.5" />
          </>
        )}
      </svg>
      {h && (
        <div
          className="pointer-events-none absolute top-1 -translate-x-1/2 rounded-xl border border-[var(--adm-line)] bg-[var(--adm-card-2)] px-3 py-1.5 text-center shadow-[var(--adm-shadow)]"
          style={{ left: `${(x(hover!) / W) * 100}%` }}
        >
          <p className="text-[11px] text-[var(--adm-muted)]">{shortDay(h.day)}</p>
          <p className="text-sm font-bold tabular-nums">{fmt(h.value)}</p>
        </div>
      )}
    </div>
  );
}

/** Кольцо с долями (до 4 частей) и подписью в центре */
export function Donut({ parts, center, sub }: { parts: { label: string; value: number; color: string }[]; center: string; sub: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const R = 54;
  const C = 2 * Math.PI * R;
  let off = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative h-[150px] w-[150px] shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="70" cy="70" r={R} fill="none" stroke="var(--adm-line)" strokeWidth="16" />
          {parts.map((p) => {
            const len = (p.value / total) * C;
            const el = <circle key={p.label} cx="70" cy="70" r={R} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${Math.max(0, len - 3)} ${C}`} strokeDashoffset={-off} strokeLinecap="round" />;
            off += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold tabular-nums">{center}</span>
          <span className="text-[11px] text-[var(--adm-muted)]">{sub}</span>
        </div>
      </div>
      <ul className="min-w-[140px] flex-1 space-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="flex-1">{p.label}</span>
            <span className="font-semibold tabular-nums">{pct(p.value, total)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Горизонтальные полосы: название, полоса, число */
export function Bars({ rows, empty = 'Пока нет данных', unit }: { rows: { label: string; value: number; note?: string }[]; empty?: string; unit?: string }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-[var(--adm-muted)]">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="text-sm">
          <div className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate">{r.label}</span>
            {r.note && <span className="shrink-0 text-xs text-[var(--adm-muted)]">{r.note}</span>}
            <span className="shrink-0 font-semibold tabular-nums">
              {fmt(r.value)}
              {unit ? <span className="ml-0.5 text-xs font-normal text-[var(--adm-muted)]">{unit}</span> : null}
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--adm-line)]">
            <div className="adm-grad h-full rounded-full" style={{ width: `${Math.max(3, (r.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Путь до брони: ступени с долей от первого шага и переходом от предыдущего */
export function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const first = steps[0]?.value || 1;
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => {
        const share = pct(s.value, first);
        const step = i ? pct(s.value, steps[i - 1].value) : 100;
        return (
          <li key={s.label}>
            <div className="flex items-baseline gap-2 text-sm">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--adm-soft)] text-[11px] font-bold">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{s.label}</span>
              <span className="font-semibold tabular-nums">{fmt(s.value)}</span>
              <span className="w-14 shrink-0 text-right text-xs tabular-nums text-[var(--adm-muted)]">{share}%</span>
            </div>
            <div className="mt-1.5 flex items-center gap-2 pl-7">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--adm-line)]">
                <div className="adm-grad h-full rounded-full" style={{ width: `${Math.max(2, share)}%` }} />
              </div>
              {i > 0 && <span className="w-14 shrink-0 text-right text-[11px] text-[var(--adm-muted)]">→ {step}%</span>}
              {i === 0 && <span className="w-14 shrink-0" />}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Столбики (часы суток, дни недели) с подсказкой */
export function Columns({ values, labels, every = 1, title }: { values: number[]; labels: string[]; every?: number; title: (i: number) => string }) {
  const max = Math.max(1, ...values);
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div>
      <div className="relative flex h-[120px] items-end gap-[3px]" onPointerLeave={() => setHover(null)}>
        {values.map((v, i) => (
          <div key={i} className="flex h-full flex-1 items-end" onPointerEnter={() => setHover(i)}>
            <div
              className={`w-full rounded-t-[4px] transition ${hover === i ? 'opacity-100' : 'opacity-80'}`}
              style={{ height: `${Math.max(3, (v / max) * 100)}%`, background: 'linear-gradient(180deg, var(--adm-blue), var(--adm-violet))' }}
            />
          </div>
        ))}
        {hover != null && (
          <div
            className="pointer-events-none absolute -top-2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-[var(--adm-line)] bg-[var(--adm-card-2)] px-2 py-1 text-xs shadow-[var(--adm-shadow)]"
            style={{ left: `${((hover + 0.5) / values.length) * 100}%` }}
          >
            {title(hover)}: <b className="tabular-nums">{fmt(values[hover])}</b>
          </div>
        )}
      </div>
      <div className="mt-1.5 flex gap-[3px] text-[10px] text-[var(--adm-muted)]">
        {labels.map((l, i) => (
          <span key={i} className="flex-1 text-center">
            {i % every === 0 ? l : ''}
          </span>
        ))}
      </div>
    </div>
  );
}
