import 'server-only';
import type { Prisma } from '@/generated/prisma/client';

/**
 * All that belongs to an order. It stands alone, because the emails need it as well: they are sent by services that the
 * queries about orders use themselves.
 */
export const everything = {
  // As they stood in the cart: their ids are made one after the other
  items: {
    orderBy: { id: 'asc' },
    include: { extras: { orderBy: { id: 'asc' } }, product: { select: { ground: true, hasPlaque: true } } },
  },
  // Two things may happen in the same millisecond. What the team notes for itself never reaches a page of the shop
  events: { where: { type: { not: 'NOTE' } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  payments: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  branch: true,
} satisfies Prisma.OrderInclude;
