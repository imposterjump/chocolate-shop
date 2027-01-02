// The only place for these numbers. The BR numbers are in docs/REQUIREMENTS.md.

export const PIECES_PER_BOX = 15; // every item is one box of this many, BR-30
export const MAX_QUANTITY = 50; // items on one line of the cart, and in one order, BR-13
export const MAX_LINES = 30; // of a cart that comes from the browser
export const PLAQUE_MAX = 20; // characters of the name in chocolate, counted with Intl.Segmenter so that Arabic vowel marks do not count, BR-12
export const CARD_TEXT_MAX = 200; // BR-12

export const DAYS_AHEAD = 30; // BR-11
export const PAYMENT_MINUTES = 30; // a card order holds its stock this long, BR-08
export const MAX_OPEN_CASH_ORDERS = 3; // per phone or email, BR-25

export const STAGE_PLACES = 4; // boxes that take turns on the landing page, BR-17
export const NEW_DAYS = 14; // BR-20
export const MOST_ORDERED_DAYS = 30; // BR-21
export const PERIODS = ['today', '7', '30', '90', 'all'] as const; // on the dashboard, today is always one of the days, FR-ADB-06

export const PRICE_MAX = 1_000_000; // fils, 10,000 AED
export const STOCK_MAX = 9999;
export const USES_MAX = 99_999; // of a discount code
export const FEE_MAX = 50_000; // fils, 500 AED for a delivery
export const EXTRA_MAX = 100_000; // fils, 1,000 AED for one extra
export const FREE_FROM_MAX = 99; // items
export const HOURS_AHEAD_MAX = 168; // a week
export const TIMES_MAX = 8; // of one day
export const ROWS_MAX = 20; // branches, and extras
export const CLOSED_DAYS_MAX = 100;
export const PHOTOS_MAX = 30; // of one item

export const UPLOAD_MAX_BYTES = 12 * 1024 * 1024;
export const PAGE_SIZE = 50; // rows of a list in the admin

/** Against misuse, each for one person, address or order in 10 minutes (services/limits.ts, ARCHITECTURE 15). */
export const IN_TEN_MINUTES = {
  order: 5, // for one phone, and for one email
  orderAddress: 60, // low numbers per address would hit honest people: a whole mobile network may share one
  codeAddress: 100, // codes that do not exist
  find: 10,
  findAddress: 60,
  pay: 20,
  device: 60, // that wants to hear about an order
} as const;

/** Longest texts that zod accepts. */
export const TEXT = {
  name: 80,
  area: 80,
  line: 160,
  note: 300,
  itemName: 60,
  sentence: 120,
  alt: 160,
  about: 2000,
  teamNote: 500,
} as const;
