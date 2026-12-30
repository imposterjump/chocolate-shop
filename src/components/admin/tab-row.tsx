'use client';

import { type ReactNode, useEffect, useRef } from 'react';

type Props = {
  label: string;
  /** Which of the tabs is chosen */
  at: number;
  className?: string;
  children: ReactNode;
};

/** The tabs are wider than a phone. The chosen one stands in the middle, also when a link or new words have chosen it. */
export function TabRow({ label, at, className = '', children }: Props) {
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const tab = row.current?.children[at];
    if (row.current && tab instanceof HTMLElement)
      row.current.scrollLeft = tab.offsetLeft - (row.current.clientWidth - tab.offsetWidth) / 2;
  }, [at]);
  return (
    <nav ref={row} aria-label={label} className={`tabs ${className}`}>
      {children}
    </nav>
  );
}
