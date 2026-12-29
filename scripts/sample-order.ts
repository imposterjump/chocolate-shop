import { env } from '@/lib/env';
import { db } from '@/server/db';

// Prints the links of orders for pages.mjs, which looks at the pages that have a secret address

if (env.APP_ENV === 'production') {
  console.error('This is the real shop. Its orders are nobody’s business.');
  process.exit(1);
}

/** The card page needs an order that waits. It is a copy of a sample order and has no boxes, so no stock is touched. */
async function waiting() {
  const where = { contactEmail: { endsWith: '@example.com' }, items: { some: {} } };
  const { id: _, number: __, ...sample } = await db.order.findFirstOrThrow({ where, orderBy: { number: 'asc' } });
  const token = 'an-order-that-waits-for-its-payment';
  const order = {
    ...sample,
    token,
    idempotencyKey: token,
    status: 'AWAITING_PAYMENT',
    paymentMethod: 'CARD',
    paymentStatus: 'UNPAID',
    paymentExpiresAt: new Date(Date.now() + 60 * 60_000),
  } as const;
  await db.order.upsert({ where: { token }, create: order, update: order });
  return token;
}

console.log(JSON.stringify({ waiting: await waiting() }));
await db.$disconnect();
