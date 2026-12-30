import { Emirate, type OrderStatus } from '@/generated/prisma/enums';
import { ID } from './key';

/** The tabs above the orders, as they stand in the address: ?tab=new. Without one it is the list of all. */
export const TABS = {
  new: 'NEW',
  preparing: 'PREPARING',
  out: 'OUT_FOR_DELIVERY',
  done: 'DELIVERED',
  cancelled: 'CANCELLED',
} as const satisfies Record<string, OrderStatus>;
export type Tab = keyof typeof TABS;

/** ?sort=placed: the newest, the latest, the most on top. With a minus it is turned round. */
export const COLUMNS = { due: 'dueFrom', placed: 'placedAt', delivered: 'deliveredAt', total: 'totalFils' } as const;
export type By = keyof typeof COLUMNS;
/** "next": what has to be made, then what is on its way, then what is over */
export type Sort = 'next' | By | `-${By}`;
export const SORTS: Sort[] = ['next', ...(Object.keys(COLUMNS) as By[]).flatMap((by): Sort[] => [by, `-${by}`])];

/** ?date=placed-7: the moment that counts, the day it begins on, counted from today, and how many days it takes. */
export const DATES = {
  'due-today': ['dueFrom', 0, 1],
  'due-tomorrow': ['dueFrom', 1, 1],
  'due-7': ['dueFrom', 0, 7],
  'placed-today': ['placedAt', 0, 1],
  'placed-7': ['placedAt', -6, 7],
  'placed-30': ['placedAt', -29, 30],
  'placed-90': ['placedAt', -89, 90],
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
export function sayWhere({ page = 1, ...where }: Partial<Where>) {
  const params = new URLSearchParams();
  for (const name of ['q', 'client', 'tab', 'date', 'place', 'sort'] as const) {
    const value = where[name];
    if (value) params.set(name, value);
  }
  if (page > 1) params.set('page', String(page));
  return params.size > 0 ? `?${params}` : '';
}

/** Whoever looks for somebody wants to see their newest order first, everybody else what is next. */
export const usualSort = ({ q, client }: Pick<Where, 'q' | 'client'>): Sort => (q || client ? 'placed' : 'next');

/** What pressing a heading does: it sorts, turns that round, and then leads back to the usual order. */
export function turn(by: By, where: Where): Sort | undefined {
  const sort = where.sort ?? usualSort(where);
  if (sort === by) return `-${by}`;
  return sort === `-${by}` ? undefined : by;
}

/** Only a part of the orders is shown, and not because of a tab. */
export const isPart = ({ q, client, date, place }: Where) => Boolean(q || client || date || place);
