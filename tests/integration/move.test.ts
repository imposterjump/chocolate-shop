import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as actions from '@/server/actions/admin/orders';
import { db } from '@/server/db';
import { provider } from '@/server/payments/provider';
import { startPayment } from '@/server/services/payments';
import { invite, password, removePeople, signIn } from './people';
import { closeShop, givenItem, givenOrder, givenShop, line, readOrder } from './shop';

// The team takes on or cancels an order while its customer stands on the page of the gateway

const browser = vi.hoisted(() => ({ cookie: '' }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ cookie: browser.cookie }) }));
vi.mock('next/cache', () => ({ refresh: () => {} }));
vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));

beforeEach(async () => {
  await givenShop();
  await removePeople();
  await invite('mona@test.example', 'staff', password);
  browser.cookie = (await signIn('mona@test.example')).cookie;
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  await closeShop();
  await removePeople();
  await db.$disconnect();
});

/** Its customer is on the page of the gateway in this moment. */
async function paying() {
  const { id, token } = await givenOrder([line(await givenItem(100))], { payment: 'CARD' });
  const soon = (minutes: number) => new Date(Date.now() + minutes * 60_000); // the actions take the time of this moment
  await db.order.update({
    where: { id },
    data: { paymentExpiresAt: soon(1), dueFrom: soon(24 * 60), dueUntil: soon(27 * 60) },
  });
  await startPayment(db, token, new Date());
  return { id, ref: (await db.payment.findFirstOrThrow({ where: { orderId: id } })).providerRef };
}
const move = (id: string, to: 'CANCELLED' | 'NEW') =>
  actions.moveOrder({ id, expected: 'AWAITING_PAYMENT', to, tell: false });

test('the gateway closes its page before the order is cancelled or taken on', async () => {
  const close = vi.spyOn(provider, 'close');
  for (const to of ['CANCELLED', 'NEW'] as const) {
    const { id, ref } = await paying();
    expect(await move(id, to)).toMatchObject({ ok: true });
    expect(close.mock.calls.at(-1)).toEqual([ref]);
    expect(await readOrder(id)).toMatchObject({ status: to });
  }
  expect(close).toHaveBeenCalledTimes(2);
});

test('paid in the very moment it is cancelled: it stays, and the team is told', async () => {
  vi.spyOn(provider, 'close').mockResolvedValue('PAID');
  const { id } = await paying();
  expect(await move(id, 'CANCELLED')).toMatchObject({ ok: false, error: { code: 'STATUS_CHANGED' } });
  expect(await readOrder(id)).toMatchObject({ status: 'NEW', paymentStatus: 'PAID' });
});
