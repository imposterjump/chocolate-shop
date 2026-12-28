import type { ReactNode } from 'react';

/** The next step, in reach of the thumb. Always the last child of main, and one per page. */
export function Bar({ children }: { children: ReactNode }) {
  return <div className="bar">{children}</div>;
}
