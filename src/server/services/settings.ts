import 'server-only';
import type { z } from 'zod';
import { dayToDb } from '@/lib/dates';
import type { SettingsInput } from '@/lib/settings';
import type { Database } from '../db';

/**
 * All that was touched, or nothing. It says how everything shall be, so sent twice it changes nothing, and if two owners
 * change the same thing, the last one wins. A branch and an extra are never deleted, orders still show them.
 */
export const saveSettings = (db: Database, input: z.output<typeof SettingsInput>) =>
  db.$transaction(async (tx) => {
    const { branches = [], windows, extras = [], closedDays, ...settings } = input;
    // One save after the other, so that two never wait for each other
    await tx.$executeRaw`SELECT 1 FROM "StoreSettings" WHERE id = 1 FOR NO KEY UPDATE`;
    await tx.storeSettings.update({ where: { id: 1 }, data: { ...settings, closedDays: closedDays?.map(dayToDb) } });

    for (const { id, ...data } of branches) {
      const position = await tx.branch.count(); // a new one is the last
      await tx.branch.upsert({ where: { id }, create: { id, position, ...data }, update: data });
    }
    for (const { id, ...data } of extras) {
      const position = await tx.extra.count();
      await tx.extra.upsert({ where: { id }, create: { id, position, ...data }, update: data });
    }

    if (!windows) return;
    // Orders keep their two moments. They are locked before their time, as everywhere (ARCHITECTURE 7.4)
    const kept = windows.map(({ id }) => id);
    await tx.$executeRaw`UPDATE "Order" SET "windowId" = NULL
      WHERE "windowId" IS NOT NULL AND "windowId" <> ALL(${kept})`;
    await tx.timeWindow.deleteMany({ where: { id: { notIn: kept } } });
    for (const { id, ...data } of windows) {
      await tx.timeWindow.upsert({ where: { id }, create: { id, ...data }, update: data });
    }
  });
