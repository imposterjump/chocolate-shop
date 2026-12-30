import { Emirate, type OrderStatus } from '@/generated/prisma/enums';
import { ID } from './key';
import type { PERIODS } from './limits';

/** The tabs above the orders, as they stand in the address: ?tab=new. Without one it is the list of all. */
export const TABS = {
  new: 'NEW',
  preparing: 'PREPARING',
  out: 'OUT_FOR_DELIVERY',
  waiting: 'AWAITING_PAYMENT',
  done: 'DELIVERED',
  cancelled: 'CANCELLED',
} as const satisfies Record<string, OrderStatus>;
export type Tab = keyof typeof TABS;

/** What sorts the orders */
export const COLUMNS = { due: 'dueFrom', placed: 'placedAt', delivered: 'deliveredAt', total: 'totalFils' } as const;
export type By = keyof typeof COLUMNS;
/** "next": what has to be made, then what is on its way, both the next due first, then what is over */
export type Sort = 'next' | By | `-${By}`;
export const SORTS: Sort[] = ['next', ...(Object.keys(COLUMNS) as By[]).flatMap((by): Sort[] => [by, `-${by}`])];

/**
 * ?date=placed-7: the moment that counts, the day it begins on, counted from today, and how many days it takes. "late" is
 * whatever should have arrived by now, on any day.
 */
export const DATES = {
  late: null,
  'due-today': ['dueFrom', 0, 1],
  'due-tomorrow': ['dueFrom', 1, 1],
  'due-7': ['dueFrom', 0, 7],
  'placed-today': ['placedAt', 0, 1],
  'placed-7': ['placedAt', -6, 7],
  'placed-30': ['placedAt', -29, 30],
  'placed-90': ['placedAt', -89, 90],
  'delivered-today': ['deliveredAt', 0, 1],
  'delivered-7': ['deliveredAt', -6, 7],
  'delivered-30': ['deliveredAt', -29, 30],
} as const;
export type DateName = keyof typeof DATES;

type Params = Record<string, unknown>;
export type Where = {
  tab?: Tab;
  page: number;
  q: string;
  /** All orders of one client, by id: nothing personal stands in an address */
  client?: string;
  sort?: Sort;
  date?: DateName;
  /** An emirate, or the id of a branch */
  place?: string;
};

const oneOf = <Name extends string>(names: Record<Name, unknown>, value: unknown) =>
  typeof value === 'string' && Object.hasOwn(names, value) ? (value as Name) : undefined;
const idOf = (value: unknown) => (typeof value === 'string' && ID.test(value) ? value : undefined);

/** What an address asks for. Anybody can type one, so what makes no sense is the beginning. */
export function readWhere({ tab, page, q, client, sort, date, place }: Params): Where {
  const n = Number(page);
  // Without the invisible direction marks that come along when a name or an email is copied from an Arabic sentence
  const words =
    typeof q === 'string'
      ? q
          .replace(/\p{Bidi_Control}/gu, '')
          .trim()
          .slice(0, 100)
      : '';
  const where = {
    tab: oneOf(TABS, tab),
    page: Number.isInteger(n) && n > 0 && n < 100_000 ? n : 1,
    q: words,
    client: words ? undefined : idOf(client), // whoever types something looks among all
    date: oneOf(DATES, date),
    place: oneOf(Emirate, place) ?? idOf(place),
  };
  const asked = SORTS.find((one) => one === sort);
  return { ...where, sort: asked === usualSort(where) ? undefined : asked };
}

/** The same as the end of an address, without what is only the beginning. */
export function sayWhere({ page = 1, ...where }: Partial<Omit<Where, 'sort'>> & { sort?: string }) {
  const params = new URLSearchParams();
  for (const name of ['q', 'client', 'tab', 'date', 'place', 'sort'] as const) {
    const value = where[name];
    if (value) params.set(name, value);
  }
  if (page > 1) params.set('page', String(page));
  const query = params.toString(); // its .size is too young for iOS 16
  return query ? `?${query}` : '';
}

/** The orders behind a number of the dashboard: placed in this time. */
export const placedIn = (period: (typeof PERIODS)[number], where: Pick<Partial<Where>, 'tab' | 'sort'> = {}) =>
  `/admin/orders${sayWhere({ ...where, date: period === 'all' ? undefined : `placed-${period}` })}`;

/**
 * What stands on top as long as nobody sorts: of all orders what is next, in a tab with open ones the next due. Whoever looks
 * for somebody wants to see their newest order, and what is over goes by the day too.
 */
export function usualSort({ q, client, tab, date }: Pick<Where, 'q' | 'client' | 'tab' | 'date'>): Sort {
  if (date?.startsWith('delivered')) return 'delivered';
  if (q || client || tab === 'done' || tab === 'cancelled') return 'placed';
  return tab ? '-due' : 'next';
}

/** Only a part of the orders is shown, and not because of a tab. */
export const isPart = ({ q, client, date, place }: Where) => Boolean(q || client || date || place);
