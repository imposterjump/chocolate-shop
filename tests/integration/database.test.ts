import { afterAll, beforeAll, expect, test } from 'vitest';
import type { Prisma } from '@/generated/prisma/client';
import { db } from '@/server/db';

// The rules at the end of the migrations: the database refuses what must never be, even if our code is wrong.

const person = { name: 'Test', email: 'database@example.com' };
const slug = 'database';
let customerId: string;

const clean = async () => {
  await db.order.deleteMany({ where: { contactEmail: person.email } });
  await db.customer.deleteMany({ where: { email: person.email } });
  await db.product.deleteMany({ where: { slug } });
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

const place = (order: Pick<Prisma.OrderUncheckedCreateInput, 'isPickup' | 'deliveryFeeFils'> & Partial<Address>) =>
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
  const delivery = { isPickup: false, deliveryFeeFils: 3000 };
  await place({ ...delivery, ...address });
  for (const missing of Object.keys(address))
    await expect(place({ ...delivery, ...address, [missing]: null }), missing).rejects.toThrow(
      'Order_delivery_has_address',
    );
});

test('a pickup needs no address and never has a fee', async () => {
  await place({ isPickup: true, deliveryFeeFils: 0 });
  await expect(place({ isPickup: true, deliveryFeeFils: 3000 })).rejects.toThrow('Order_pickup_is_free');
  await place({ ...address, isPickup: false, deliveryFeeFils: 0 }); // a delivery can be free too, BR-04
});
