import { randomInt, randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from '../../src/generated/prisma/client';

/** The database of the shop that is tested: only for what a page cannot do, such as taking away again what a test has made. */
export const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const made: { id: string; customerId: string }[] = [];
/** Takes away again what `waitingOrder` has made in this file, and what these customers have ordered since. */
export async function forgetOrders() {
  const mine = made.splice(0);
  const [ids, customers] = [mine.map(({ id }) => id), mine.map(({ customerId }) => customerId)];
  await db.order.deleteMany({ where: { OR: [{ id: { in: ids } }, { customerId: { in: customers } }] } });
  await db.customer.deleteMany({ where: { id: { in: customers } } });
}

/** What makes of it an order in cash that has just arrived. */
export const CASH = { status: 'NEW', paymentMethod: 'CASH', paymentExpiresAt: null, payments: {} } as const;

/** An order of the test's own that waits for its payment. No box belongs to it, so the shop stays as it is. */
export async function waitingOrder(data: Partial<Prisma.OrderUncheckedCreateInput> = {}) {
  const token = randomUUID();
  const contact = {
    contactName: 'Sara Ahmed',
    contactEmail: `${token}@paying.example.com`,
    contactPhone: `+97150${randomInt(1_000_000, 9_999_999)}`,
  };
  const customer = await db.customer.create({
    data: { email: contact.contactEmail, name: contact.contactName, phone: contact.contactPhone, locale: 'en' },
  });
  const due = Date.now() + 26 * 3_600_000;
  const create = () =>
    db.order.create({
      data: {
        ...contact,
        token,
        idempotencyKey: token,
        customerId: customer.id,
        status: 'AWAITING_PAYMENT',
        locale: 'en',
        emirate: 'DUBAI',
        area: 'Al Safa',
        addressLine: 'Street 12, Villa 3',
        dueFrom: new Date(due),
        dueUntil: new Date(due + 3 * 3_600_000),
        subtotalFils: 15_500,
        deliveryFeeFils: 3000,
        totalFils: 18_500,
        vatRateBps: 0,
        vatFils: 0,
        paymentMethod: 'CARD',
        paymentExpiresAt: new Date(Date.now() + 30 * 60_000),
        payments: { create: { provider: 'demo', providerRef: randomUUID(), amountFils: 18_500 } },
        ...data,
      },
    });
  const order = await create().catch(create); // the number is drawn, and now and then it belongs to another order: the shop draws again too
  made.push({ id: order.id, customerId: customer.id });
  return order;
}

/** A chocolate of the test's own. Hidden, unless the test says otherwise. */
export function chocolate(data: Partial<Prisma.ProductCreateInput> = {}) {
  const name = `Test ${randomUUID().slice(0, 8)}`;
  const texts = { nameEn: name, nameAr: name, descriptionEn: 'For a test.', descriptionAr: 'للتجربة.' };
  return db.product.create({
    data: { ...texts, slug: name.toLowerCase().replace(' ', '-'), priceFils: 15500, stock: 14, ...data },
  });
}
