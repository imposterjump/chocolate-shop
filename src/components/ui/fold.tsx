import type { ReactNode } from 'react';

type Props = { title: string; hint?: string; children: ReactNode };

/** Closed until somebody asks for it. The small line says what is inside. */
export function Fold({ title, hint, children }: Props) {
  return (
    <details className="fold group">
      <summary>
        <span>
          {title}
          {hint && <small className="text-muted block text-[.9375rem] font-normal group-open:hidden">{hint}</small>}
        </span>
        <i aria-hidden="true" />
      </summary>
      {children}
    </details>
  );
}
