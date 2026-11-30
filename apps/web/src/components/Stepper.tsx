'use client';

import { Icon } from './Icon';

export function Stepper({
  label,
  hint,
  value,
  min = 0,
  max = 10,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div>
        <p className="font-medium">{label}</p>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label={`${label}: меньше`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line hover:border-ink disabled:opacity-30"
        >
          <Icon name="minus" size={18} />
        </button>
        <span className="w-5 text-center text-lg font-semibold" aria-live="polite">
          {value}
        </span>
        <button
          type="button"
          aria-label={`${label}: больше`}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line hover:border-ink disabled:opacity-30"
        >
          <Icon name="plus" size={18} />
        </button>
      </div>
    </div>
  );
}
