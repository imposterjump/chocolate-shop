'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useId, useState } from 'react';

type Props = {
  /** How many there are, and in which order they stand */
  line: ReactNode;
  isFiltered: boolean;
  children: ReactNode;
};

/**
 * What narrows the orders down, beside the search. A phone shows no headings that could be pressed: there a line says how
 * the orders stand, and opens the fields right below it.
 */
export function Filter({ line, isFiltered, children }: Props) {
  const t = useTranslations('admin.orders');
  const [isOpen, setIsOpen] = useState(isFiltered);
  const id = useId();
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1 @min-[43.75rem]/page:hidden">
        {line}
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={id}
          onClick={() => setIsOpen(!isOpen)}
          className="text-link ms-auto"
        >
          {t('filter')}
        </button>
      </p>
      <div
        id={id}
        className={`${isOpen ? 'grid' : 'hidden'} grid-cols-[repeat(auto-fit,minmax(min(100%,9em),1fr))] gap-3.5 @min-[43.75rem]/page:contents`}
      >
        {children}
      </div>
    </>
  );
}
