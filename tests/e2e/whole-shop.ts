import type { Prisma } from '../../src/generated/prisma/client';
import { db } from './database';

/** What the owner sets for the whole shop. Only for tests that run alone. */
export const set = (data: Prisma.StoreSettingsUpdateInput) => db.storeSettings.update({ where: { id: 1 }, data });

/** Remembers how the shop is set. The answer puts everything back, what was added is gone again. */
export async function rememberShop() {
  const [{ id: _, ...settings }, windows, branches] = await Promise.all([
    db.storeSettings.findUniqueOrThrow({ where: { id: 1 } }),
    db.timeWindow.findMany(),
    db.branch.findMany(),
  ]);
  const others = (rows: { id: string }[]) => ({ where: { id: { notIn: rows.map(({ id }) => id) } } });
  return async () => {
    await set(settings);
    await db.branch.deleteMany(others(branches));
    await db.timeWindow.deleteMany(others(windows));
    for (const { id, ...data } of branches) await db.branch.update({ where: { id }, data });
    for (const { id, ...data } of windows) await db.timeWindow.update({ where: { id }, data });
  };
}
