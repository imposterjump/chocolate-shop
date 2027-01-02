import { afterAll, beforeAll, expect, test } from 'vitest';
import type { Prisma } from '@/generated/prisma/client';
import { db } from '@/server/db';

// The rules at the end of the migrations: the database refuses what must never be, even if our code is wrong.

const person = { name: 'Test', email: 'database@example.com' };
const slug = 'database';
const branch = { id: slug, nameEn: '-', nameAr: '-', addressEn: '-', addressAr: '-', position: 0 };
let customerId: string;

const clean = async () => {
  await db.order.deleteMany({ where: { contactEmail: person.email } });
  await db.customer.deleteMany({ where: { email: person.email } });
  await db.product.deleteMany({ where: { slug } });
  await db.branch.deleteMany({ where: { id: branch.id } });
};
beforeAll(async () => {
  await clean();
  customerId = (await db.customer.create({ data: person })).id;
  await db.product.create({
    data: { slug, nameEn: '-', nameAr: '-', descriptionEn: '-', descriptionAr: '-', stock: 1 },
  });
});
afterAll(async () => {
  await clean();
  await db.$disconnect();
});

// Otherwise an order that we have given up stays open in a connection that goes to the next customer (server/db.ts)
test('the database ends a transaction by itself, after Prisma and before we stop listening', async () => {
  expect(await db.$queryRaw`SHOW transaction_timeout`).toEqual([{ transaction_timeout: '12s' }]);
});

test('the stock never falls below 0', async () => {
  const sell = (count: number) => db.product.update({ where: { slug }, data: { stock: { decrement: count } } });
  await expect(sell(2)).rejects.toThrow('Product_stock_not_negative');
  expect((await sell(1)).stock).toBe(0);
});

test('an item without a price cannot be visible', async () => {
  const change = (data: Prisma.ProductUpdateInput) => db.product.update({ where: { slug }, data });
  await expect(change({ isVisible: true })).rejects.toThrow('Product_visible_with_price');
  await change({ isVisible: true, priceFils: 16500 });
  await expect(change({ priceFils: 0 })).rejects.toThrow('Product_visible_with_price');
});

const place = (order: Pick<Prisma.OrderUncheckedCreateInput, 'branchId' | 'deliveryFeeFils'> & Partial<Address>) =>
  db.order.create({
    data: {
      ...order,
      customerId,
      token: crypto.randomUUID(),
      idempotencyKey: crypto.randomUUID(),
      status: 'NEW',
      locale: 'en',
      contactName: person.name,
      contactEmail: person.email,
      contactPhone: '+971501234567',
      dueFrom: new Date('2026-12-29T12:00:00Z'),
      dueUntil: new Date('2026-12-29T15:00:00Z'),
      subtotalFils: 16500,
      totalFils: 16500 + order.deliveryFeeFils,
      vatRateBps: 0,
      vatFils: 0,
      paymentMethod: 'CASH',
    },
  });
type Address = Pick<Prisma.OrderUncheckedCreateInput, 'emirate' | 'area' | 'addressLine'>;
const address: Address = { emirate: 'DUBAI', area: 'Al Safa', addressLine: 'Street 12, Villa 3' };

test('a delivery needs its whole address', async () => {
  const delivery = { deliveryFeeFils: 3000 };
  await place({ ...delivery, ...address });
  for (const missing of Object.keys(address))
    await expect(place({ ...delivery, ...address, [missing]: null }), missing).rejects.toThrow(
      'Order_delivery_has_address',
    );
});

test('a pickup needs no address and never has a fee', async () => {
  const branchId = branch.id;
  await db.branch.create({ data: branch });
  await place({ branchId, deliveryFeeFils: 0 });
  await expect(place({ branchId, deliveryFeeFils: 3000 })).rejects.toThrow('Order_pickup_is_free');
  await place({ ...address, deliveryFeeFils: 0 }); // a delivery can be free too, BR-04
  await expect(db.branch.delete({ where: { id: branchId } })).rejects.toThrow('Order_branchId_fkey'); // it is switched off instead
});
