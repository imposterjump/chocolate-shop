import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';

/** What is wrong with an answer that is not typed. "Place order" leads here, so it can have the focus. */
export const Wrong = ({ children }: { children: ReactNode }) => (
  <p data-wrong tabIndex={-1} className="mb-3 flex items-start gap-2 font-medium text-danger">
    <Icon name="warn" className="mt-[3px] size-[18px]" />
    <span>{children}</span>
  </p>
);
