import type { ReactNode } from 'react';
import type { Emirate } from '@/generated/prisma/enums';
import type { Draft } from '@/lib/checkout';
import type { Times } from '@/lib/types';
import type { AccountCode } from '@/server/queries/account';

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

/** What the shop offers at this moment. */
export type Shop = {
  now: Date;
  delivery: Times;
  /** Null: the shop only delivers */
  pickup: Times | null;
  hours: { delivery: number; pickup: number };
  emirates: Emirate[];
  branches: Branch[];
  hasCard: boolean;
  phone: string;
  /** What the shop knows about whoever is signed in, from their account and their last orders */
  known: Partial<Draft>;
  /** The codes of their account */
  codes: AccountCode[];
};
