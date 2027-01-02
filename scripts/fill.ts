import { execSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@/generated/prisma/client';

// A shop with a busy year behind it: 50,000 orders in a database of its own, `fill_test`, to see whether the pages are still
// fast then. Every run begins anew. The shop itself and its photos are never touched

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://shop:shop@localhost:5432/shop');
url.pathname = '/fill_test';
process.env.DATABASE_URL = url.href;
process.env.UPLOADS_DIR = join(tmpdir(), 'shop-fill');

const run = (command: string) => execSync(command, { stdio: 'inherit' });
run('npx prisma migrate deploy');
// Not the connection of the shop: that one ends whatever takes longer than 12 seconds, and a step here may need more
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
await db.$executeRaw`TRUNCATE "Order", "Customer" CASCADE`;
run('npm run owner:ensure');
run('npm run db:seed');

/**
 * Copies of the sample orders with everything that belongs to them, each on another day of the last year. What is not named
 * stays as it is in the sample. A few are lost, because their number was drawn twice.
 */
const copies = `generate_series(1, ${Math.ceil(51_500 / (await db.order.count()))}) n`;
const back = `(n % 365) * interval '1 day'`;
const copyOf = (table: Prisma.ModelName, changes: string, where = 'true') => {
  // All but `search`, which the database fills in by itself
  const columns = Object.keys(Prisma[`${table}ScalarFieldEnum`]).filter((name) => name !== 'search');
  return `
  INSERT INTO "${table}" (${columns.map((name) => `"${name}"`)}) SELECT ${columns.map((name) => `copy."${name}"`)}
  FROM "${table}" one, ${copies},
    LATERAL jsonb_populate_record(one, jsonb_build_object('id', one.id || '-' || n, ${changes})) copy
  WHERE ${where} ON CONFLICT DO NOTHING`;
};
const ofOrder = `EXISTS (SELECT FROM "Order" WHERE id = copy."orderId")`;

const steps = [
  copyOf('Customer', `'email', n || one.email, 'userId', null, 'createdAt', one."createdAt" - ${back}`),
  copyOf(
    'Order',
    `'number', random(100000, 999999), 'token', one.token || n, 'idempotencyKey', one."idempotencyKey" || n,
     'customerId', one."customerId" || '-' || n,
     'status', CASE WHEN n % 365 = 0 OR one.status = 'CANCELLED' THEN one.status ELSE 'DELIVERED' END,
     'placedAt', one."placedAt" - ${back}, 'dueFrom', one."dueFrom" - ${back}, 'dueUntil', one."dueUntil" - ${back},
     'cancelledAt', one."cancelledAt" - ${back},
     'deliveredAt', CASE WHEN n % 365 = 0 OR one.status = 'CANCELLED' THEN one."deliveredAt" ELSE one."dueFrom" - ${back} END`,
  ),
  copyOf('OrderItem', `'orderId', one."orderId" || '-' || n`, ofOrder),
  copyOf(
    'OrderItemExtra',
    `'orderItemId', one."orderItemId" || '-' || n`,
    'EXISTS (SELECT FROM "OrderItem" WHERE id = copy."orderItemId")',
  ),
  copyOf('OrderEvent', `'orderId', one."orderId" || '-' || n, 'createdAt', one."createdAt" - ${back}`, ofOrder),
  copyOf(
    'Payment',
    `'orderId', one."orderId" || '-' || n, 'providerRef', one."providerRef" || n, 'createdAt', one."createdAt" - ${back}`,
    ofOrder,
  ),
  `UPDATE "Payment" p SET status = 'REFUNDED' FROM "Order" o
   WHERE o.id = p."orderId" AND o.status = 'CANCELLED' AND p.id LIKE '%-%'`,
  `INSERT INTO "OrderEvent" (id, "orderId", type, by, message, failed, "createdAt")
   SELECT o.id || message, o.id, 'NOTIFICATION', 'SYSTEM', message, random() < 0.002, o."placedAt"
   FROM "Order" o, unnest(ARRAY['received', 'team', 'delivered']) message`,
  'VACUUM ANALYZE',
];
for (const step of steps) await db.$executeRawUnsafe(step);

console.log(
  `${await db.order.count()} orders. To open this shop: DATABASE_URL=…/fill_test UPLOADS_DIR=${process.env.UPLOADS_DIR}`,
);
await db.$disconnect();
