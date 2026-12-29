import { createHmac, randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import type { Customer } from '../../src/generated/prisma/client';
import { db, waitingOrder } from './database';

// A customer of the test's own who is signed in, without Google: their session is written into the database, and its
// signed cookie into the browser

const mail = '@customer.example.com';
const mine: string[] = [];
const HOUR = 3_600_000;

export async function signedIn(page: Page, name = 'Lina Haddad') {
  const id = randomUUID();
  const email = id + mail;
  const me = { email, name, phone: '+971501234567', locale: 'en' } as const;
  const user = { id, name, email, emailVerified: true, role: 'customer', customer: { create: me } };
  const { customer } = await db.user.create({ data: user, include: { customer: true } });
  await db.session.create({ data: { id, token: id, userId: id, expiresAt: new Date(Date.now() + 24 * HOUR) } });
  mine.push(id);
  const signature = createHmac('sha256', process.env.BETTER_AUTH_SECRET ?? '')
    .update(id)
    .digest('base64');
  const url = process.env.APP_URL ?? 'http://localhost:3000';
  const value = encodeURIComponent(`${id}.${signature}`);
  await page.context().addCookies([{ name: 'better-auth.session_token', value, url, httpOnly: true, sameSite: 'Lax' }]);
  return customer as Customer;
}

/** An order that has reached them. */
export function arrived(customer: Customer, data: Parameters<typeof waitingOrder>[0] = {}) {
  const { id: customerId, email: contactEmail, name: contactName } = customer;
  const placedAt = new Date(Date.now() - 72 * HOUR);
  const due = { dueFrom: new Date(Date.now() - 48 * HOUR), dueUntil: new Date(Date.now() - 45 * HOUR) };
  const paid = { status: 'DELIVERED', paymentMethod: 'CASH', paymentExpiresAt: null, payments: {} } as const;
  return waitingOrder({ customerId, contactEmail, contactName, placedAt, ...due, ...paid, ...data });
}

/** Takes away again everybody that these tests have made, with their orders. */
export async function forgetCustomers() {
  const emails = mine.map((id) => id + mail);
  const orders = await db.order.findMany({ where: { contactEmail: { in: emails } }, select: { token: true } });
  await db.order.deleteMany({ where: { contactEmail: { in: emails } } });
  const guests = orders.map(({ token }) => `${token}@paying.example.com`); // waitingOrder makes one for each
  const deleted = { startsWith: 'deleted-' };
  await db.customer.deleteMany({
    where: { OR: [{ email: { in: [...emails, ...guests] } }, { email: deleted, orders: { none: {} } }] },
  });
  await db.user.deleteMany({ where: { id: { in: mine } } });
}
