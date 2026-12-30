import type { OrderStatus } from '@/generated/prisma/enums';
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

type Params = Record<string, string | string[] | undefined>;
export type Where = {
  tab?: Tab;
  page: number;
  q: string;
  /** All orders of one client, by id: nothing personal stands in an address */
  client?: string;
};

/** What an address asks for. Anybody can type one, so what makes no sense is the beginning. */
export function readWhere({ tab, page, q, client }: Params): Where {
  const n = Number(page);
  return {
    tab: typeof tab === 'string' && Object.hasOwn(TABS, tab) ? (tab as Tab) : undefined,
    page: Number.isInteger(n) && n > 0 && n < 100_000 ? n : 1,
    q: typeof q === 'string' ? q.trim().slice(0, 100) : '',
    client: typeof client === 'string' && ID.test(client) ? client : undefined,
  };
}

/** The same as the end of an address, without what is only the beginning. */
export function sayWhere({ tab, page = 1, q, client }: Partial<Where>) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (client) params.set('client', client);
  if (tab) params.set('tab', tab);
  if (page > 1) params.set('page', String(page));
  return params.size > 0 ? `?${params}` : '';
}
