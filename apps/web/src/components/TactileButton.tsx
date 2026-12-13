import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * «Тактильная» кнопка: коралловая капсула с терракотовой нижней гранью и бликом.
 * При нажатии опускается на грань (физический отклик).
 */
const SHELL = [
  'group relative isolate flex h-[60px] w-full items-center justify-center rounded-full px-6',
  'bg-[linear-gradient(var(--act-dir),var(--act-from)_0%,var(--act-to)_100%)] text-white',
  'shadow-[0_6px_0_var(--act-edge),0_12px_22px_var(--act-glow),inset_0_2px_0_rgba(255,255,255,0.35),inset_0_-2px_0_rgba(0,0,0,0.12)]',
  'mb-1.5 transition-[transform,box-shadow,filter] duration-100 hover:brightness-105',
  'active:translate-y-[5px] active:shadow-[0_1px_0_var(--act-edge),0_4px_10px_var(--act-glow),inset_0_2px_0_rgba(255,255,255,0.3)]',
  'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal',
].join(' ');

function Face({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Блик сверху */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-6 top-[5px] -z-10 h-[42%] rounded-full bg-[linear-gradient(180deg,rgba(255,255,255,0.5)_0%,rgba(255,255,255,0)_100%)]" />
      <span className="truncate text-[18px] font-bold tracking-tight [text-shadow:0_1px_0_rgba(150,40,15,0.35),0_2px_4px_rgba(150,40,15,0.35)]">{children}</span>
    </>
  );
}

export function TactileButton({
  children,
  href,
  onClick,
  disabled,
  ariaLabel,
  className = '',
  type = 'button',
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  type?: 'button' | 'submit';
}) {
  if (href && !disabled) {
    return (
      <Link href={href} aria-label={ariaLabel} className={`${SHELL} ${className}`}>
        <Face>{children}</Face>
      </Link>
    );
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`${SHELL} disabled:pointer-events-none disabled:opacity-50 ${className}`}
    >
      <Face>{children}</Face>
    </button>
  );
}
