'use client';

import { useState } from 'react';
import { PASSWORD_MIN } from '@/lib/auth';

/** Проверка пароля: не короче PASSWORD_MIN, есть буквы и цифры (так же настроим в Supabase) */
export function passwordProblems(pw: string): string[] {
  const p: string[] = [];
  if (pw.length < PASSWORD_MIN) p.push(`не меньше ${PASSWORD_MIN} символов`);
  if (!/\p{L}/u.test(pw)) p.push('буквы');
  if (!/\d/.test(pw)) p.push('цифры');
  return p;
}

/**
 * Поле пароля с кнопкой «Показать». mode="new" — для нового пароля
 * (подсказка требований, autocomplete=new-password, чтобы менеджер паролей предложил сохранить).
 */
export function PasswordField({
  id,
  value,
  onChange,
  mode,
  autoFocus,
  label = 'Пароль',
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  mode: 'new' | 'current';
  autoFocus?: boolean;
  label?: string;
}) {
  const [show, setShow] = useState(false);
  const problems = passwordProblems(value);
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      <div className="relative mt-2">
        <input
          id={id}
          name={mode === 'new' ? 'new-password' : 'password'}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={mode === 'new' ? 'new-password' : 'current-password'}
          autoFocus={autoFocus}
          autoCapitalize="none"
          spellCheck={false}
          maxLength={72}
          className="h-14 w-full rounded-btn border border-line bg-white pl-4 pr-28 text-base outline-none focus:border-teal short:h-12"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-pressed={show}
          className="absolute right-1.5 top-1/2 h-10 -translate-y-1/2 rounded-full px-3 text-sm font-semibold text-teal-text hover:bg-teal-soft"
        >
          {show ? 'Скрыть' : 'Показать'}
        </button>
      </div>
      {mode === 'new' && (
        <p className={`mt-1.5 text-xs ${value && problems.length ? 'text-coral-text' : 'text-ink/70'}`}>
          {!value ? `Не меньше ${PASSWORD_MIN} символов, буквы и цифры` : problems.length ? `Ещё нужно: ${problems.join(', ')}` : '✓ Хороший пароль'}
        </p>
      )}
    </div>
  );
}
