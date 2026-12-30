'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import { usePathname } from '@/i18n/navigation';

/** Tells the header which page it stands on and how far that was scrolled. What it looks like then stands in header.css. */
export function HeaderFrame({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const here = usePathname();
  // 'close': one looks at a single thing, there wide screens have the arrow too
  const at = here === '/' ? 'first' : /^\/(shop\/|cart)/.test(here) ? 'close' : undefined;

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
    look();
    addEventListener('scroll', look, { passive: true });
    return () => removeEventListener('scroll', look);
  }, []);

  return (
    <header ref={ref} className="header group" data-at={at}>
      {children}
    </header>
  );
}
