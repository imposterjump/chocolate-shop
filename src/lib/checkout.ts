import type { Emirate, PaymentMethod } from '@/generated/prisma/enums';
import { changed } from './changed';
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

export const EMPTY: Draft = {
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
export const readDraft = (): Partial<Draft> => JSON.parse(recall(KEY) ?? '{}');
/** An order that was sent and got no answer (use-order.ts) */
export const SENT = 'order key';
/** What was typed, and what was sent: nothing of it is left for whoever uses this tab next. */
export function dropDraft() {
  forget(KEY);
  forget(SENT);
}
export const keepCode = (code: string) => remember(KEY, JSON.stringify({ ...readDraft(), code }));

/**
 * Keeps only what differs from what stood there at the beginning. So whoever signs in half way finds everything that they
 * have not answered yet, and a new name in the account counts here too. An address is one answer: never the street of one
 * and the emirate of another.
 */
export function keepDraft(draft: Draft, start: Draft) {
  const answers = changed(draft, start);
  const { emirate, area, line, isPickup } = draft;
  const isAddress = 'emirate' in answers || 'area' in answers || 'line' in answers;
  const address = isAddress && { emirate, area, line };
  remember(KEY, JSON.stringify({ ...answers, ...address, ...(isPickup && { isPickup }) })); // the cart asks for a pickup too
}
