import 'server-only';
import type { OrderStatus } from '@/generated/prisma/enums';
import { isOver, stepOf } from '@/lib/status';

/** Every email about an order: to the customer, and "team" to the shop. Their texts have the same names. */
export const MESSAGES = ['received', 'way', 'ready', 'delivered', 'pickedUp', 'cancelled', 'time', 'team'] as const;
export type Message = (typeof MESSAGES)[number];
export type ForCustomer = Exclude<Message, 'team'>;

const messageFor = (status: OrderStatus, isPickup: boolean): ForCustomer | null => {
  if (status === 'OUT_FOR_DELIVERY') return isPickup ? 'ready' : 'way';
  if (status === 'DELIVERED') return isPickup ? 'pickedUp' : 'delivered';
  return status === 'CANCELLED' ? 'cancelled' : null;
};

type Move = { from: OrderStatus; to: OrderStatus; isPickup: boolean; hasNewTime: boolean };
/**
 * What the customer hears when an order goes from one status to another. One that was cancelled or never paid is confirmed
 * like a new one when the team takes it on. Null: nothing, as for "being prepared".
 */
export const messageOf = ({ from, to, isPickup, hasNewTime }: Move): ForCustomer | null =>
  messageFor(to, isPickup) ?? (stepOf(from) < 0 ? 'received' : hasNewTime ? 'time' : null);

type Order = { status: OrderStatus; branchId: string | null };
/** Whether a message is still true: never "your order arrives" for one that was cancelled a moment ago. */
export const isTrue = (message: Message, { status, branchId }: Order) =>
  message === 'received' || message === 'time' || message === 'team'
    ? !isOver(status) && status !== 'AWAITING_PAYMENT'
    : message === messageFor(status, branchId !== null);

type Sent = { type: string; message: string | null; failed: boolean };
/** What the team can send again: what has failed and was not sent since, and "We have your order" always (FR-NTF-04). */
export function toSendAgain(order: Order & { events: Sent[] }) {
  const last = new Map(
    order.events.flatMap(({ type, message, failed }) => (type === 'NOTIFICATION' ? [[message, failed]] : [])),
  );
  return MESSAGES.filter((message) => isTrue(message, order))
    .map((message) => ({ message, failed: last.get(message) === true }))
    .filter(({ message, failed }) => failed || message === 'received');
}
