import 'server-only';
import { db } from '../db';

/** Everything the shop shows: first the boxes of the landing page by their place, then the others, oldest first. */
export const listItems = () =>
  db.product.findMany({
    where: { isVisible: true, archivedAt: null },
    orderBy: [{ stagePosition: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
    include: {
      sizes: { where: { archivedAt: null }, orderBy: { position: 'asc' } },
      images: { orderBy: { position: 'asc' }, take: 1 },
    },
  });
