import type { Prisma } from '../../src/generated/prisma/client';
import { db } from './database';

/** What the owner sets for the whole shop. Only for tests that run alone. */
export const set = (data: Prisma.StoreSettingsUpdateInput) => db.storeSettings.update({ where: { id: 1 }, data });

/** Remembers how the shop is set. The answer puts everything back. */
export async function rememberShop() {
  const [{ id: _, ...settings }, windows, branches] = await Promise.all([
    db.storeSettings.findUniqueOrThrow({ where: { id: 1 } }),
    db.timeWindow.findMany(),
    db.branch.findMany(),
  ]);
  return async () => {
    await set(settings);
    for (const { id, isActive } of branches) await db.branch.update({ where: { id }, data: { isActive } });
    for (const { id, maxOrders } of windows) await db.timeWindow.update({ where: { id }, data: { maxOrders } });
  };
}
