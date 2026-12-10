import type { ReactNode } from 'react';

/** Раздел для рекламодателей: плашки с тенью поглубже (переопределяем --shadow-soft только здесь) */
export default function BusinessLayout({ children }: { children: ReactNode }) {
  return <div className="biz-page">{children}</div>;
}
