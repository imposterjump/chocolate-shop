import 'server-only';
import type { Locale } from '@/i18n/routing';
import type { Database, Db } from '../db';
import type { Device } from '../rules/devices';

/** For one order, or for one person of the team. Nobody has more. */
const MAX = 10;

type Owner = { orderId: string } | { userId: string };

/** This device hears about one order, or about every new one. Saved again it is the same device, and the newest stay. */
export async function saveDevice(db: Database, device: Device, owner: Owner, locale: Locale) {
  const orderId = 'orderId' in owner ? owner.orderId : null;
  await db.$transaction(async (tx) => {
    // PostgreSQL takes two devices without an order for different ones. It may have belonged to somebody else of the team
    await tx.pushSubscription.deleteMany({ where: { endpoint: device.endpoint, orderId } });
    const tooMany = await tx.pushSubscription.findMany({
      where: owner,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: MAX - 1,
      select: { id: true },
    });
    await tx.pushSubscription.deleteMany({ where: { id: { in: tooMany.map(({ id }) => id) } } });
    await tx.pushSubscription.create({ data: { ...device, ...owner, locale } });
  });
}

/** It hears about no new orders any more. What it follows as a customer stays. */
export const forgetTeamDevice = (db: Db, endpoint: string) =>
  db.pushSubscription.deleteMany({ where: { endpoint, orderId: null } });
