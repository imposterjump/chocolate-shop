import type { Emirate, PaymentMethod } from '@/generated/prisma/enums';
import { forget, recall, remember } from './session';
import type { When } from './types';

const KEY = 'checkout';

/** Everything that somebody has chosen and typed in the checkout, also what is not shown now. */
export type Draft = {
  isPickup: boolean;
  /** Null: the earliest one */
  when: When | null;
  emirate: Emirate | null;
  area: string;
  line: string;
  note: string;
  branchId: string | null;
  name: string;
  phone: string;
  email: string;
  isForOther: boolean;
  otherName: string;
  otherPhone: string;
  /** Null: nobody has chosen yet */
  payment: PaymentMethod | null;
  code: string;
};

const EMPTY: Draft = {
  isPickup: false,
  when: null,
  emirate: null,
  area: '',
  line: '',
  note: '',
  branchId: null,
  name: '',
  phone: '',
  email: '',
  isForOther: false,
  otherName: '',
  otherPhone: '',
  payment: null,
  code: '',
};

type Offer = { emirates: Emirate[]; branches: { id: string }[]; hasCard: boolean };

/** What stands on the page: what was chosen, as far as the shop still offers it. Null: it has to be chosen again. */
export function shownOf(draft: Draft, { emirates, branches, hasCard }: Offer): Draft {
  const isPickup = draft.isPickup && branches.length > 0;
  // The only one needs no choice. But it never takes the place of another one that was chosen
  const chosen = <T>(all: T[], one: T | null) =>
    (one === null && all.length === 1 ? all[0] : all.find((other) => other === one)) ?? null;
  const branchIds = branches.map(({ id }) => id);
  const usual = draft.isForOther && !isPickup ? 'CARD' : 'CASH'; // nobody likes to pay for a gift they receive
  return {
    ...draft,
    isPickup,
    emirate: chosen(emirates, draft.emirate),
    branchId: chosen(branchIds, draft.branchId),
    payment: hasCard ? (draft.payment ?? usual) : 'CASH',
  };
}

// Only as long as the tab is open, and never in the address: it is somebody's name, phone and home
export const readDraft = (): Draft => ({ ...EMPTY, ...JSON.parse(recall(KEY) ?? '{}') });
export const keepDraft = (draft: Draft) => remember(KEY, JSON.stringify(draft));
export const dropDraft = () => forget(KEY);
