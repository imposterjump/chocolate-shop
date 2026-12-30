import type { ReactNode } from 'react';

/**
 * The next step, in reach of the thumb. One per page, and always the last child: of main, or of the form that fills it.
 * Away: only its room at the end of the page is there.
 */
export function Bar({ isAway = false, children }: { isAway?: boolean; children?: ReactNode }) {
  return <div className={isAway ? 'bar away' : 'bar'}>{children}</div>;
}
