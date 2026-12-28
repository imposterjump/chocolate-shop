'use client';

import { type ReactNode, useEffect, useRef } from 'react';

/** Tells the header how far the page was scrolled. What it looks like then stands in frame.css. */
export function HeaderFrame({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    let last = scrollY;
    const look = () => {
      const say = (name: string, is: boolean) => ref.current?.classList.toggle(name, is);
      const stage = document.querySelector('.stage')?.getBoundingClientRect();
      say('scrolled', scrollY > 24);
      say('past', stage !== undefined && stage.bottom < 90);
      // Phones: it leaves while reading on and comes back with the first move up
      if (scrollY > last && scrollY - last < 8) return;
      say('away', scrollY > last && scrollY > 140);
      last = scrollY;
    };
    // "Chocolates" pressed for the second time: the address stays the same, so Next.js does not scroll
    const jump = (event: MouseEvent) => {
      const link = (event.target as Element).closest('a');
      const stays = event.defaultPrevented && link?.hash && link.href === location.href;
      if (stays) document.querySelector(link.hash)?.scrollIntoView();
    };
    const stay = new AbortController();
    const { signal } = stay;
    addEventListener('scroll', look, { passive: true, signal });
    addEventListener('click', jump, { signal });
    look();
    return () => stay.abort();
  }, []);

  return (
    <header ref={ref} className="header">
      {children}
    </header>
  );
}
