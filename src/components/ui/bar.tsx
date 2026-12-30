import type { ReactNode } from 'react';

/** The next step, in reach of the thumb. One per page, and always the last child: of main, or of the form that fills it. */
export function Bar({ children }: { children?: ReactNode }) {
  return <div className="bar">{children}</div>;
}
