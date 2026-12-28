import type { ReactNode } from 'react';

/** Nothing here yet: one line, one sentence, one action. */
export function Empty({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-[400px] place-content-center justify-items-center gap-3.5 bg-tile p-8 text-center">
      <h2 className="display [--fs:1.9rem]">{title}</h2>
      {text && <p className="max-w-[30ch]">{text}</p>}
      {children}
    </div>
  );
}
