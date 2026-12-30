import 'server-only';
import { fail, Refusal, type Result, settle } from '@/lib/result';
import { isOver } from '@/lib/status';
import type { Actor, Address, Contact, When } from '@/lib/types';
import type { Database, Db } from '../db';
import { readTime, whoWasFaster } from './status';

type Input = {
  orderId: string;
  /** As the page showed it. If somebody has saved meanwhile, nothing is changed */
  updatedAt: Date;
  to: Address | { branchId: string };
  contact: Contact;
  /** Only if it gets another time */
  when?: When;
  by: Actor & { type: 'TEAM' };
  now: Date;
};

/** What the history calls each field. Only the names are written down, never what stood there: that is personal. */
const NAMES = {
  emirate: 'address',
  area: 'address',
  addressLine: 'address',
  driverNote: 'driverNote',
  branchId: 'branch',
  contactName: 'name',
  contactPhone: 'phone',
  contactEmail: 'email',
  recipientName: 'receiver',
  recipientPhone: 'receiver',
} as const;
type Field = keyof typeof NAMES;
export type Changed = (typeof NAMES)[Field] | 'time';

/**
 * Corrects where an order goes, who gets it and when (FR-AOR-09), as long as it is not finished. A delivery stays a
 * delivery and a pickup a pickup. The team may choose a time that is full, closed or less than 24 hours away.
 */
export async function editDetails(db: Database, input: Input): Promise<Result<{ timeChanged: boolean }>> {
  const { when, now } = input;
  const newTime = when && (await readTime(when, now));
  if (when && !newTime) return fail({ code: 'SLOT_UNAVAILABLE' });
  return settle(() => db.$transaction((tx) => edit(tx, input, newTime)));
}

async function edit(tx: Db, input: Input, newTime: Awaited<ReturnType<typeof readTime>>) {
  const { orderId, updatedAt, to, contact, by, now } = input;
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR NO KEY UPDATE`;
  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Refusal({ code: 'NOT_FOUND' });
  if (isOver(order.status)) throw new Refusal(await whoWasFaster(tx, order));
  if (+order.updatedAt !== +updatedAt) {
    throw new Refusal({ code: 'CHANGED_MEANWHILE', details: { time: order.updatedAt.toISOString() } });
  }
  if ('branchId' in to !== (order.branchId !== null)) throw new Refusal({ code: 'VALIDATION', field: 'to' });
  if ('branchId' in to && (await tx.branch.count({ where: { id: to.branchId } })) === 0) {
    throw new Refusal({ code: 'VALIDATION', field: 'to.branchId' }); // removed in the settings a moment ago
  }

  const timeChanged = Boolean(
    newTime && (+newTime.dueFrom !== +order.dueFrom || +newTime.dueUntil !== +order.dueUntil),
  );
  const data = {
    ...('branchId' in to
      ? { branchId: to.branchId }
      : { emirate: to.emirate, area: to.area, addressLine: to.line, driverNote: to.note ?? null }),
    contactName: contact.name,
    contactEmail: contact.email,
    contactPhone: contact.phone,
    recipientName: contact.recipient?.name ?? null,
    recipientPhone: contact.recipient?.phone ?? null,
  } satisfies Partial<Record<Field, unknown>>;
  const isNew = ([field, value]: [string, unknown]) => value !== order[field as Field];
  const names = Object.entries(data)
    .filter(isNew)
    .map(([field]): Changed => NAMES[field as Field]);
  const changed = new Set(timeChanged ? [...names, 'time' as const] : names);
  if (changed.size === 0) return { timeChanged }; // "Save" without having changed anything
  await tx.order.update({
    where: { id: orderId },
    data: {
      ...data,
      ...newTime,
      ...(timeChanged && { timeChangedAt: now }),
      events: {
        create: { type: 'EDIT', by: by.type, actorId: by.userId, message: [...changed].join(' '), createdAt: now },
      },
    },
  });
  return { timeChanged };
}
