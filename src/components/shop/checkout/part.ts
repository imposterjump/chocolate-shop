import type { ReactNode } from 'react';
import type { Draft } from '@/lib/checkout';

/** What every question of the checkout gets. */
export type Part = {
  /** What stands on the page now */
  draft: Draft;
  change: (news: Partial<Draft>) => void;
  /** What to do at this field, once somebody has left it wrong or pressed "Place order" */
  missing: (field: keyof Draft) => ReactNode;
  /** Somebody has left this field */
  leave: (field: keyof Draft) => void;
};

/** A branch in the language of the page. */
export type Branch = { id: string; name: string; address: string };
