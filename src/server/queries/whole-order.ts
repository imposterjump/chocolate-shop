import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import type { PhotoInfo } from '@/lib/photo';
import { db } from '../db';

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

/** The two ways to line orders up. The id decides between equals: page by page each order comes exactly once. */
export const NEXT_FIRST = [{ dueFrom: 'asc' }, { id: 'asc' }] satisfies Prisma.OrderOrderByWithRelationInput[];
export const NEWEST_FIRST = [{ placedAt: 'desc' }, { id: 'desc' }] satisfies Prisma.OrderOrderByWithRelationInput[];

/** The photos as they were when it was ordered. As long as an order shows them, nobody removes them (services/cleanup.ts). */
export async function getPhotosOf({
  items,
}: {
  items: { imageKey: string | null }[];
}): Promise<Record<string, PhotoInfo>> {
  const keys = items.flatMap(({ imageKey }) => imageKey ?? []);
  const select = { key: true, width: true, height: true, blurDataUrl: true, isCutout: true };
  const photos = await db.productImage.findMany({ where: { key: { in: keys } }, select });
  return Object.fromEntries(photos.map((photo) => [photo.key, photo]));
}
