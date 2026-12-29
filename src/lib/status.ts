import type { OrderStatus } from '@/generated/prisma/enums';

/** The way of an order, from left to right. */
export const STEPS = ['NEW', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const satisfies OrderStatus[];
/** -1: it waits for its payment, or was cancelled. */
export const stepOf = (status: OrderStatus) => (STEPS as readonly OrderStatus[]).indexOf(status);
/** Nothing more happens to it by itself. */
export const isOver = (status: OrderStatus) => status === 'DELIVERED' || status === 'CANCELLED';

const PICKUP = { OUT_FOR_DELIVERY: 'READY', DELIVERED: 'PICKED_UP' } as const;

/** Under which name the texts know a status. The only place that knows that a pickup has other words for two of them. */
export const wordFor = <Status extends OrderStatus>(status: Status, isPickup: boolean) =>
  isPickup && status in PICKUP ? PICKUP[status as keyof typeof PICKUP] : status;
