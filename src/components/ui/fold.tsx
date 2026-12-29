import type { ReactNode } from 'react';

type Props = {
  title: string;
  hint?: ReactNode;
  /** Something in it is used already. Whoever opens or closes it by hand is not overruled */
  isOpen?: boolean;
  children: ReactNode;
};

/** Closed until somebody asks for it. The small line says what is inside. */
export function Fold({ title, hint, isOpen, children }: Props) {
  return (
    <details open={isOpen} className="fold group">
      <summary>
        <span>
          {title}
          {hint && (
            <small className="text-muted block text-balance text-[.9375rem] font-normal leading-snug group-open:hidden">
              {hint}
            </small>
          )}
        </span>
        <i aria-hidden="true" />
      </summary>
      {children}
    </details>
  );
}
