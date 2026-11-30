import Link from 'next/link';
import type { ReactNode } from 'react';

/** Оформление юридических страниц: заголовок, дата, текст */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-[760px] px-4 py-8 md:px-8">
      <Link href="/" className="text-sm font-semibold text-teal-text underline underline-offset-4">
        На главную
      </Link>
      <h1 className="mt-4 font-display text-3xl font-bold md:text-4xl">{title}</h1>
      <p className="mt-1 text-sm text-muted">Редакция от {updated}</p>
      <div className="mt-6 space-y-4 leading-relaxed [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">{children}</div>
    </article>
  );
}
