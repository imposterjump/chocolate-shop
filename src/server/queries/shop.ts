import 'server-only';
import { cache } from 'react';
import { db } from '../db';

const isInShop = { isVisible: true, archivedAt: null };
const images = {
  orderBy: { position: 'asc' },
  select: { key: true, width: true, height: true, blurDataUrl: true, isCutout: true, altEn: true, altAr: true },
} as const;

/** Everything the shop shows: first the boxes of the landing page by their place, then the others, oldest first. */
export const getShop = cache(() =>
  db.product.findMany({
    where: isInShop,
    orderBy: [{ stagePosition: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
    include: { images: { ...images, take: 1 } },
  }),
);
