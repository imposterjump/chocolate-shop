import type { OrderStatus } from '@/generated/prisma/enums';

/** The way of an order, from left to right. */
export const STEPS = ['NEW', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const satisfies OrderStatus[];
/** -1: it waits for its payment, or was cancelled. */
export const stepOf = (status: OrderStatus) => (STEPS as readonly OrderStatus[]).indexOf(status);
const OPEN: OrderStatus[] = ['AWAITING_PAYMENT', 'NEW', 'PREPARING', 'OUT_FOR_DELIVERY'];
const OVER: OrderStatus[] = ['DELIVERED', 'CANCELLED'];
/** Nothing more happens to it by itself. */
export const isOver = (status: OrderStatus) => OVER.includes(status);
/** The same for a question to the database. By name, never "not over": only then it finds the few open ones by its index. */
export const whereOver = (isOver: boolean) => ({ in: isOver ? OVER : OPEN });
const RUNNING: OrderStatus[] = ['NEW', 'PREPARING', 'OUT_FOR_DELIVERY'];
/** Somebody has been waiting for it longer than they were told. The dashboard and the list of orders ask the same. */
export const whereLate = (now: Date) => ({ status: { in: RUNNING }, dueUntil: { lte: now } });

const PICKUP = { OUT_FOR_DELIVERY: 'READY', DELIVERED: 'PICKED_UP' } as const;

/** Under which name the texts know a status. The only place that knows that a pickup has other words for two of them. */
export const wordFor = <Status extends OrderStatus>(status: Status, isPickup: boolean) =>
  isPickup && status in PICKUP ? PICKUP[status as keyof typeof PICKUP] : status;

/** The title above the address: where an order goes, or where it went. */
export function goalTitle(isPickup: boolean, isDone: boolean) {
  if (isPickup) return isDone ? 'order.wasPickup' : 'order.toPickup';
  return isDone ? 'order.went' : 'order.to';
}
