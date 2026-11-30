'use client';

/** Желаемый бюджет в сутки, сом — необязательно (пусто = без ограничения) */
export function BudgetInput({ value, onChange, id = 'radar-budget' }: { value: string; onChange: (v: string) => void; id?: string }) {
  return (
    <label htmlFor={id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span className="whitespace-nowrap font-semibold">Бюджет в сутки</span>
      <span className="relative">
        <input
          id={id}
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 7))}
          placeholder="любой"
          className="h-10 w-32 rounded-full border border-line bg-white pl-4 pr-11 text-base outline-none focus:border-teal"
        />
        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted">сом</span>
      </span>
      <span className="text-xs text-muted">необязательно</span>
    </label>
  );
}

/** Строка поля → число или null */
export const parseBudget = (v: string): number | null => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};
