import type { ReactNode } from 'react';

/** A page to read: a title and text on paper, in lines that are not too long. */
export function TextPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="text-page">
      <h1 className="display">{title}</h1>
      {children}
    </article>
  );
}
