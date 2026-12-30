import type { createTranslator, Messages } from 'next-intl';
import type {
  Allergen,
  DiscountType,
  Emirate,
  Ground,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '@/generated/prisma/enums';
import type { Locale } from '@/i18n/routing';
import type { PhotoInfo } from './photo';
import type { Failure } from './result';

// The shapes that pages, actions, services and rules hand to each other. Agreed in docs/ARCHITECTURE.md 5, "Contracts":
// add a field when it is needed, do not rename. Enums come from generated/prisma/enums, which the browser may load.
// Money is in fils, a day is a text such as 2026-12-28, minutes count from midnight in Dubai.

export type Text = { en: string; ar: string };

/** Works in pages and in emails, and knows our texts: a key that does not exist does not compile. */
export type Translator = ReturnType<typeof createTranslator<Messages>>;

/** Who did something, for the history of an order. */
export type Actor = { type: 'TEAM'; userId: string } | { type: 'CUSTOMER' } | { type: 'SYSTEM' };

/** What a tile says about its item, one thing at most (BR-19). */
export type ItemNote = { code: 'SOLD_OUT' | 'NEW' | 'MOST_ORDERED' } | { code: 'LEFT'; count: number };

// ── Cart and quote ───────────────────────────────────────────────────────────

export type CartLine = {
  id: string; // random, made by the browser. /shop/x?line=<id> edits this line
  productId: string;
  quantity: number;
  inscription?: string;
  extras: { extraId: string; text?: string }[];
  seenFils?: number; // price of one box with extras as this browser saw it last. Only to say "it was 165"
};

export type PricingInput = {
  lines: { quantity: number; unitFils: number }[]; // one box with its extras
  code?: { type: DiscountType; value: number; maxDiscountFils: number | null };
  deliveryFeeFils: number; // 0 for a pickup
  freeDeliveryFromItems: number;
  vatRateBps: number; // 500 is 5%. 0 without a tax number
};

export type Totals = {
  itemCount: number;
  subtotalFils: number;
  discountFils: number;
  deliveryFeeFils: number;
  totalFils: number;
  vatFils: number;
  itemsUntilFree: number;
};

export type QuoteLine = CartLine & {
  slug: string;
  name: Text;
  photo: PhotoInfo | null;
  ground: Ground;
  extraNames: { extraId: string; name: Text; priceFils: number }[];
  unitFils: number; // price plus extras
  lineFils: number;
  left: number; // what is there for this line. Two lines may hold the same item
};

export type Problem = { lineId: string } & (
  | { code: 'OUT_OF_STOCK'; left: number } // the first two block the order
  | { code: 'NOT_AVAILABLE'; extraId?: string }
  | { code: 'PRICE_CHANGED'; wasFils: number; nowFils: number } // this one only informs
);

export type Quote = Totals & {
  lines: QuoteLine[];
  problems: Problem[];
  code: { code: string; failure?: Failure } | null;
  paused: boolean;
  vatRateBps: number; // the order keeps it
  feeIfDeliveredFils: number; // what a delivery of this cart costs, also while pickup is chosen
  allergens: Allergen[]; // of everything in it, each once
};

// ── Times for deliveries and pickups ─────────────────────────────────────────

/** What the browser sends: a day in Dubai and one of the times of that day. */
export type When = { day: string; windowId: string };

export type TimesInput = {
  windows: { id: string; startMinute: number; endMinute: number; maxOrders: number | null }[];
  closedDays: string[];
  hoursAhead: number; // 24: no time begins earlier than that after ordering, BR-11
  booked: Record<string, number>; // key: `${day} ${windowId}`
  now: Date;
};

export type Times = {
  days: {
    day: string;
    closed: boolean;
    windows: { id: string; from: Date; until: Date; reason?: 'FULL' | 'TOO_SOON' }[];
  }[]; // 31 days, begins with today
  first: (When & { from: Date; until: Date }) | null; // the earliest that can be chosen, and what the checkout preselects
};

// ── Orders ───────────────────────────────────────────────────────────────────

export type Address = { emirate: Emirate; area: string; line: string; note?: string };

export type Contact = {
  name: string;
  email: string;
  phone: string;
  recipient?: { name: string; phone: string };
};

export type PlaceOrderInput = {
  key: string; // the same key never creates a second order
  lines: CartLine[];
  code?: string;
  totalSeenFils: number;
  when: When;
  timeSeen: { from: Date; until: Date }; // the owner may move a time while the checkout is open
  to: Address | { branchId: string }; // delivered there, or picked up at this branch
  contact: Contact;
  payment: PaymentMethod;
  locale: Locale;
};

export type OrderFacts = {
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  isTimeOver: boolean;
};

/** What changing the status of an order brings with it. */
export type StatusEffects = {
  stock: 'GIVE_BACK' | 'TAKE' | null;
  payment: 'PAID' | 'UNPAID' | null;
  becomesCash: boolean;
  needsNewTime: boolean;
};
