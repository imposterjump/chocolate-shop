import { afterAll, beforeEach, expect, test } from 'vitest';
import { ok } from '@/lib/result';
import type { CartLine, PlaceOrderInput } from '@/lib/types';
import { db } from '@/server/db';
import { placeOrder } from '@/server/services/orders';
import { closeShop, givenCode, givenItem, givenShop, HOME, late, line, NOW, orderInput, PICKUP, SARA } from './shop';

let ribbon: string;
let card: string;
beforeEach(async () => {
  ({ ribbon, card } = await givenShop());
});
afterAll(async () => {
  await closeShop();
  await db.$disconnect();
});

type Context = Partial<Parameters<typeof placeOrder>[2]>;
const place = async (lines: CartLine[], more: Partial<PlaceOrderInput> = {}, context: Context = {}) =>
  placeOrder(db, await orderInput(lines, more), { now: NOW, ...context });
const read = (number: number) =>
  db.order.findUniqueOrThrow({
    where: { number },
    include: { items: { include: { extras: { orderBy: { unitPriceFils: 'desc' } } } }, events: true, customer: true },
  });
/** An order that has to work, with everything that stands in the database afterwards. */
async function placed(...args: Parameters<typeof place>) {
  const answer = await place(...args);
  if (!answer.ok) throw new Error(`refused: ${JSON.stringify(answer.error)}`);
  return read(answer.data.number);
}
const refusal = async (...args: Parameters<typeof place>) => {
  const answer = await place(...args);
  return answer.ok ? 'placed' : answer.error;
};
const stockOf = async ({ id }: { id: string }) => (await db.product.findUniqueOrThrow({ where: { id } })).stock;
const nothingHappened = async () =>
  expect([await db.order.count(), await db.customer.count({ where: { userId: null } })]).toEqual([0, 0]);

test('a delivery, from the cart to every column of the order', async () => {
  const image = { key: 'photo', width: 1, height: 1, blurDataUrl: '', isCutout: true, altEn: '', altAr: '' };
  const names = { nameEn: 'The Evening Box', nameAr: 'علبة المساء' };
  const box = await givenItem(165, { ...names, images: { create: image } });
  const code = await givenCode('WELCOME10');
  const extras = [{ extraId: ribbon }, { extraId: card, text: 'For you' }];
  const order = await placed([line(box, 2, { inscription: 'سارة', extras })], {
    code: 'welcome10',
    to: { ...HOME, note: 'Call first' },
    contact: { ...SARA, recipient: { name: 'Lina', phone: '+971507654321' } },
    locale: 'ar',
  });
  expect(order).toMatchObject({
    status: 'NEW',
    locale: 'ar',
    contactName: 'Sara',
    contactEmail: 'sara@example.com',
    contactPhone: '+971501234567',
    recipientName: 'Lina',
    recipientPhone: '+971507654321',
    branchId: null,
    emirate: 'DUBAI',
    area: 'Al Safa',
    addressLine: 'Street 12, Villa 3',
    driverNote: 'Call first',
    dueFrom: new Date('2026-12-29T12:00:00Z'),
    dueUntil: new Date('2026-12-29T15:00:00Z'),
    windowId: 'afternoon',
    subtotalFils: 36600,
    discountCodeId: code.id,
    discountCode: 'WELCOME10',
    discountFils: 3650, // 36.60, rounded to the smallest coin
    deliveryFeeFils: 3000,
    totalFils: 35950,
    vatRateBps: 500,
    vatFils: 1712,
    paymentMethod: 'CASH',
    paymentStatus: 'UNPAID',
    paymentExpiresAt: null,
    placedAt: NOW,
    timeChangedAt: null,
    deliveredAt: null,
    cancelledAt: null,
    customer: { ...SARA, locale: 'ar', userId: null },
    items: [
      {
        productId: box.id,
        ...names,
        imageKey: 'photo',
        unitPriceFils: 16500,
        quantity: 2,
        inscription: 'سارة',
        lineTotalFils: 36600,
        extras: [
          { extraId: ribbon, nameEn: 'Gift ribbon', nameAr: 'شريط هدية', unitPriceFils: 1000, text: null },
          { extraId: card, nameEn: 'Card', nameAr: 'بطاقة', unitPriceFils: 800, text: 'For you' },
        ],
      },
    ],
    events: [{ type: 'STATUS', by: 'CUSTOMER', fromStatus: null, toStatus: 'NEW', actorId: null, createdAt: NOW }],
  });
  expect(order.token).toMatch(/^[\w-]{22}$/); // 16 random bytes
  expect(await stockOf(box)).toBe(8);
});

test('T16: a pickup has a branch instead of an address, and no fee, with one item and with ten', async () => {
  const box = await givenItem(100, { stock: 20 });
  // Somebody who has typed a recipient before changing to pickup
  const contact = { ...SARA, recipient: { name: 'Lina', phone: '+971507654321' } };
  for (const quantity of [1, 10]) {
    expect(await placed([line(box, quantity)], { to: PICKUP, contact })).toMatchObject({
      branchId: 'quoz',
      emirate: null,
      area: null,
      addressLine: null,
      recipientName: null,
      recipientPhone: null,
      deliveryFeeFils: 0,
      totalFils: 10000 * quantity,
      windowId: 'afternoon',
      dueFrom: new Date('2026-12-29T12:00:00Z'),
    });
  }
  expect(await refusal([line(box)], { to: { branchId: 'nobody-knows' } })).toEqual({ code: 'PICKUP_CLOSED' });
  await db.branch.updateMany({ data: { isActive: false } });
  expect(await refusal([line(box)], { to: PICKUP })).toEqual({ code: 'PICKUP_CLOSED' });
});

test('order numbers have six digits, and none gives away the next', async () => {
  const box = await givenItem(100);
  const numbers: number[] = [];
  for (let n = 0; n < 3; n++) numbers.push((await placed([line(box)])).number);
  for (const number of numbers) expect(String(number)).toMatch(/^[1-9]\d{5}$/);
  const steps = numbers.slice(1).map((number, n) => Math.abs(number - (numbers[n] ?? 0)));
  expect(Math.max(...steps)).toBeGreaterThan(100);
});

test('a number that is taken already is drawn again, and nothing is sold twice', async () => {
  const box = await givenItem(100, { stock: 10 });
  const { number } = await placed([line(box)]);
  await db.$executeRawUnsafe(`CREATE SEQUENCE test_numbers START ${number}`);
  await db.$executeRaw`ALTER TABLE "Order" ALTER COLUMN number SET DEFAULT nextval('test_numbers')`;
  try {
    expect(await placed([line(box)])).toMatchObject({ number: number + 1 });
    expect(await stockOf(box)).toBe(8);
  } finally {
    await db.$executeRaw`ALTER TABLE "Order" ALTER COLUMN number SET DEFAULT random(100000, 999999)`;
    await db.$executeRaw`DROP SEQUENCE test_numbers`;
  }
});

test('an order by card waits 30 minutes for its payment, and holds its boxes', async () => {
  const box = await givenItem(100);
  expect(await placed([line(box, 3)], { payment: 'CARD' })).toMatchObject({
    status: 'AWAITING_PAYMENT',
    paymentMethod: 'CARD',
    paymentStatus: 'UNPAID',
    paymentExpiresAt: new Date('2026-12-28T10:30:00Z'),
    events: [{ toStatus: 'AWAITING_PAYMENT' }],
  });
  expect(await stockOf(box)).toBe(7);
});

test('with nothing to pay it is a cash order with nothing to collect', async () => {
  const box = await givenItem(100);
  await givenCode('PRESENT', { value: 100 });
  const order = await placed([line(box)], { code: 'PRESENT', to: PICKUP, payment: 'CARD' });
  expect(order).toMatchObject({ totalFils: 0, status: 'NEW', paymentMethod: 'CASH', paymentExpiresAt: null });
});

test('T3: a total that was changed in the browser is refused, and so is an old price', async () => {
  const box = await givenItem(100);
  const now = { code: 'PRICE_CHANGED', details: { totalFils: 13000 } };
  expect(await refusal([line(box)], { totalSeenFils: 100 })).toEqual(now);
  expect(await refusal([line(box)], { totalSeenFils: 12900 })).toEqual(now);
  await nothingHappened();
  // The total decides, not what the browser remembers of a single price
  expect(await refusal([line(box, 1, { seenFils: 9000 })])).toBe('placed');
});

test('T10: the second item is sold out: nothing changed at all', async () => {
  const [rose, evening] = [
    await givenItem(100),
    await givenItem(100, { nameEn: 'Evening', nameAr: 'المساء', stock: 1 }),
  ];
  const lines = [line(rose), line(evening, 2)];
  const soldOut = { code: 'OUT_OF_STOCK', details: { name: 'Evening', count: 1 } };
  expect(await refusal(lines)).toEqual(soldOut);
  expect(await refusal(lines, { locale: 'ar' })).toEqual({ ...soldOut, details: { name: 'المساء', count: 1 } });
  expect([await stockOf(rose), await stockOf(evening)]).toEqual([10, 1]);
  await nothingHappened();
});

test('T14: two lines of the same item count together', async () => {
  const box = await givenItem(100, { stock: 3 });
  const [two, one] = [line(box, 2, { inscription: 'Sara' }), line(box, 1, { inscription: 'Omar' })];
  expect(await refusal([two, { ...one, quantity: 2 }])).toMatchObject({ code: 'OUT_OF_STOCK', details: { count: 1 } });
  expect((await placed([two, one])).items.map(({ inscription }) => inscription).sort()).toEqual(['Omar', 'Sara']);
  expect(await stockOf(box)).toBe(0);
});

test('T15: nothing begins sooner than the hours ahead, whatever the browser sends', async () => {
  const box = await givenItem(100);
  const cart = [line(box)];
  const [exactly, tooLate] = [new Date('2026-12-28T12:00:00Z'), new Date('2026-12-28T12:01:00Z')];
  for (const to of [HOME, PICKUP]) {
    expect(await refusal(cart, { to }, { now: tooLate })).toEqual({ code: 'SLOT_TOO_SOON', details: { hours: 24 } });
    expect(await refusal(cart, { to }, { now: exactly })).toBe('placed');
  }
  // Each way has its own hours
  await db.storeSettings.update({ where: { id: 1 }, data: { deliveryHoursAhead: 48, pickupHoursAhead: 2 } });
  expect(await refusal(cart)).toEqual({ code: 'SLOT_TOO_SOON', details: { hours: 48 } });
  expect(await refusal(cart, { to: PICKUP }, { now: tooLate })).toBe('placed');
});

test('times that nobody can have', async () => {
  const cart = [line(await givenItem(100, { stock: 100 }))];
  const at = (day: string, windowId = 'afternoon') => ({ when: { day, windowId } });
  const gone = { code: 'SLOT_UNAVAILABLE' };
  expect(await refusal(cart, at('2026-12-27'))).toEqual(gone); // yesterday
  expect(await refusal(cart, at('2027-01-28'))).toEqual(gone); // 31 days ahead
  expect(await refusal(cart, at('2026-12-30', 'night'))).toEqual(gone);
  expect(await refusal(cart, at('no day'))).toEqual(gone);

  await db.storeSettings.update({ where: { id: 1 }, data: { closedDays: [new Date('2026-12-30')] } });
  expect(await refusal(cart, at('2026-12-30'))).toEqual(gone);
  expect(await refusal(cart, at('2026-12-31'))).toBe('placed');

  // The owner has moved this time while the checkout was open. Nobody gets another hour than the one they have read
  await db.timeWindow.update({ where: { id: 'morning' }, data: { startMinute: 540 } });
  expect(await refusal(cart, at('2026-12-31', 'morning'))).toEqual(gone);
});

test('the last place of a time is given once. Pickups and cancelled orders take none', async () => {
  const cart = [line(await givenItem(100, { stock: 100 }))];
  await db.timeWindow.update({ where: { id: 'afternoon' }, data: { maxOrders: 1 } });
  await placed(cart, { to: PICKUP });
  const first = await placed(cart);
  expect(await refusal(cart)).toEqual({ code: 'SLOT_FULL' });
  expect(await refusal(cart, { to: PICKUP })).toBe('placed');
  expect(await refusal(cart, { when: { day: '2026-12-30', windowId: 'afternoon' }, contact: OMAR })).toBe('placed');
  await db.order.update({ where: { id: first.id }, data: { status: 'CANCELLED' } });
  expect(await refusal(cart, { contact: OMAR })).toBe('placed');
});

const OMAR = { name: 'Omar', email: 'omar@example.com', phone: '+971509876543' };

test('a paused shop, and an emirate where nobody delivers', async () => {
  const cart = [line(await givenItem(100))];
  const to = { ...HOME, emirate: 'AJMAN' } as const;
  expect(await refusal(cart, { to })).toEqual({ code: 'AREA_CLOSED', details: { place: 'AJMAN' } });
  await db.storeSettings.update({ where: { id: 1 }, data: { acceptingOrders: false } });
  expect(await refusal(cart)).toEqual({ code: 'ORDERS_PAUSED' });
  await nothingHappened();
});

test('no more than 50 boxes in one order, however they are spread over its lines', async () => {
  const [box, other] = [await givenItem(100, { stock: 200 }), await givenItem(100, { stock: 200 })];
  const spread = [line(box, 25), line(box, 20), line(other, 6)];
  for (const payment of ['CASH', 'CARD'] as const) {
    expect(await refusal(spread, { payment })).toEqual({ code: 'TOO_MANY_BOXES' });
  }
  await nothingHappened();
  expect(await refusal([line(box, 25), line(box, 20), line(other, 5)])).toBe('placed');
});

test('the driver needs a mobile of the UAE: from the buyer or from who receives it. For a pickup nobody does', async () => {
  const cart = [line(await givenItem(100))];
  const abroad = { ...SARA, phone: '+447911123456' };
  const both = { ...abroad, recipient: { name: 'Lina', phone: '+447911654321' } };
  const wrong = { code: 'VALIDATION', field: 'contact.phone' };
  expect(await refusal(cart, { contact: abroad })).toEqual(wrong);
  expect(await refusal(cart, { contact: both })).toEqual(wrong);
  expect(await refusal(cart, { contact: both, to: PICKUP })).toBe('placed');
  const lina = { name: 'Lina', phone: '+971507654321' };
  expect(await refusal(cart, { contact: { ...abroad, recipient: lina } })).toBe('placed');
});

test('no more than three open cash orders for one mobile or one email', async () => {
  const cart = [line(await givenItem(100))];
  const [first] = [
    await placed(cart),
    await placed(cart),
    await placed(cart, { contact: { ...OMAR, phone: SARA.phone } }),
  ];
  const tooMany = { code: 'TOO_MANY_OPEN_ORDERS' };
  expect(await refusal(cart, { contact: { ...SARA, email: 'new@example.com' } })).toEqual(tooMany);
  expect(await refusal(cart, { payment: 'CARD' })).toBe('placed');
  expect(await refusal(cart, { contact: OMAR })).toBe('placed'); // this email has one, this mobile none
  await db.order.update({ where: { id: first.id }, data: { status: 'DELIVERED' } });
  expect(await refusal(cart)).toBe('placed');
  expect(await refusal(cart, { contact: { ...SARA, phone: '+971500000000' } })).toBe('placed'); // two of this email
});

test('three open cash orders stop nobody who has nothing to pay, or whose only box is gone', async () => {
  const [box, last] = [await givenItem(100), await givenItem(100, { nameEn: 'Evening', stock: 1 })];
  await givenCode('PRESENT', { value: 100 });
  for (let n = 0; n < 3; n++) await placed([line(box)]);
  expect(await refusal([line(box)], { payment: 'CARD', code: 'PRESENT', to: PICKUP })).toBe('placed');
  const input = await orderInput([line(last)], { payment: 'CARD' });
  await db.product.update({ where: { id: last.id }, data: { stock: 0 } });
  const gone = { code: 'OUT_OF_STOCK', details: { name: 'Evening', count: 0 } };
  expect(await placeOrder(db, input, { now: NOW })).toEqual({ ok: false, error: gone });
});

test('a guest is known by the email, and follows the newest order', async () => {
  const cart = [line(await givenItem(100))];
  const first = await placed(cart);
  const again = await placed(cart, { contact: { ...SARA, name: 'Sara Ali', phone: '+971500000000' } });
  expect(again.customerId).toBe(first.customerId);
  expect(again.customer).toMatchObject({ name: 'Sara Ali', phone: '+971500000000' });
  expect((await read(first.number)).contactName).toBe('Sara'); // the old order stays as it was
});

test('nobody changes an account by typing its email. Whoever is signed in only gets what is missing', async () => {
  const cart = [line(await givenItem(100))];
  const user = await db.user.create({ data: { id: 'sara', name: 'Sara Ali', email: SARA.email } });
  try {
    const data = { name: 'Sara Ali', email: SARA.email, userId: user.id };
    const { id: customerId } = await db.customer.create({ data });
    const stranger = await placed(cart, { contact: { ...SARA, name: 'Somebody' } });
    expect(stranger.customer).toMatchObject({ id: customerId, name: 'Sara Ali', phone: null });

    const contact = { name: 'Sara at work', email: 'work@example.com', phone: SARA.phone };
    const own = await placed(cart, { contact }, { customerId });
    expect(own).toMatchObject({ customerId, contactEmail: 'work@example.com' });
    expect(own.customer).toMatchObject({ name: 'Sara Ali', email: SARA.email, phone: SARA.phone });
    await placed(cart, { contact: { ...contact, phone: '+971500000000' } }, { customerId });
    expect(await db.customer.findMany()).toMatchObject([{ phone: SARA.phone }]); // and nobody new

    // Apple sends the name only once, or not at all
    await db.order.deleteMany(); // three open ones are the most (BR-25)
    await db.customer.update({ where: { id: customerId }, data: { name: '', user: { update: { name: '' } } } });
    await placed(cart, { contact: { ...contact, name: 'Sara' } }, { customerId });
    const named = await db.customer.findMany({ include: { user: true } });
    expect(named).toMatchObject([{ name: 'Sara', user: { name: 'Sara' } }]);
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});

test('codes: unknown, not reached, not mine, used up', async () => {
  const cart = [line(await givenItem(100))];
  await givenCode('BIG', { minSubtotalFils: 15000 });
  await givenCode('OMAR', { assignedOnly: true });
  await givenCode('ONCE', { usageLimit: 2 });
  expect(await refusal(cart, { code: 'NOTHING' })).toEqual({ code: 'CODE_UNKNOWN' });
  expect(await refusal(cart, { code: 'BIG' })).toMatchObject({ code: 'CODE_MIN_SUBTOTAL' });
  expect(await refusal(cart, { code: 'OMAR' })).toEqual({ code: 'CODE_NOT_YOURS' });
  await nothingHappened();
  const first = await placed(cart, { code: 'ONCE' });
  expect(await refusal(cart, { code: 'ONCE' })).toEqual({ code: 'CODE_USED' });
  expect(await refusal(cart, { code: 'ONCE', contact: OMAR })).toBe('placed');
  const lina = { name: 'Lina', email: 'lina@example.com', phone: '+971507654321' };
  expect(await refusal(cart, { code: 'ONCE', contact: lina })).toEqual({ code: 'CODE_LIMIT' });
  await db.order.update({ where: { id: first.id }, data: { status: 'CANCELLED' } });
  expect(await refusal(cart, { code: 'ONCE', contact: lina })).toBe('placed');
});

test('a code that ended while the checkout was open is the reason, not the new total', async () => {
  const cart = [line(await givenItem(100))];
  const { id } = await givenCode('TODAY');
  const { totalSeenFils } = await orderInput(cart, { code: 'TODAY' });
  expect(totalSeenFils).toBe(12000);
  await db.discountCode.update({ where: { id }, data: { endsAt: new Date('2026-12-27') } });
  expect(await refusal(cart, { code: 'TODAY', totalSeenFils })).toMatchObject({ code: 'CODE_EXPIRED' });
});

test('what is gone is named in the language of the order, and an empty cart is no order', async () => {
  const [hidden, box] = [await givenItem(100, { isVisible: false, nameAr: 'الورد' }), await givenItem(100)];
  const gone = (name: string) => ({ code: 'NOT_AVAILABLE', details: { name } });
  expect(await refusal([line(hidden)], { locale: 'ar' })).toEqual(gone('الورد'));
  await db.extra.update({ where: { id: ribbon }, data: { isAvailable: false } });
  expect(await refusal([line(box, 1, { extras: [{ extraId: ribbon }] })])).toEqual(gone('Gift ribbon'));
  expect(await refusal([])).toEqual({ code: 'VALIDATION', field: 'lines' });
  expect(await refusal([line({ id: 'nobody-knows' })])).toEqual({ code: 'VALIDATION', field: 'lines' });
  await nothingHappened();
});

test('BR-16: an old order keeps its names and prices', async () => {
  const box = await givenItem(100, { nameEn: 'Rose' });
  const { number } = await placed([line(box, 1, { extras: [{ extraId: ribbon }] })]);
  const before = await read(number);
  await db.product.update({ where: { id: box.id }, data: { nameEn: 'Tulip', priceFils: 20000, archivedAt: NOW } });
  await db.extra.update({ where: { id: ribbon }, data: { nameEn: 'Bow', priceFils: 5000 } });
  await db.storeSettings.update({ where: { id: 1 }, data: { deliveryFeeFils: 9000, vatRateBps: 1000 } });
  expect(await read(number)).toEqual(before);
});

test('the same key gives the same order, also when nothing is possible any more', async () => {
  const input = await orderInput([line(await givenItem(100, { stock: 1 }))]);
  const first = await placeOrder(db, input, { now: NOW });
  await db.storeSettings.update({ where: { id: 1 }, data: { acceptingOrders: false } });
  if (!first.ok) throw new Error('refused');
  expect(first.data.isOld).toBe(false);
  expect(await placeOrder(db, input, { now: NOW })).toEqual(ok({ ...first.data, isOld: true }));
  expect(await db.order.count()).toBe(1);
});

const lateAnswer = async (input: PlaceOrderInput, happens: () => Promise<unknown>) => {
  const answer = await placeOrder(late(happens), input, { now: NOW });
  return answer.ok ? 'placed' : answer.error;
};

test('sold out or removed in the last moment: all boxes stay, also those of the other items', async () => {
  const boxes = [await givenItem(100, { nameEn: 'Rose' }), await givenItem(100, { nameEn: 'Evening' })];
  const input = await orderInput(boxes.map((box) => line(box, 2)));
  // Each of them once, because one is locked first and the other last
  for (const { id, nameEn: name } of boxes) {
    const set = (data: { stock: number } | { archivedAt: Date | null }) => db.product.update({ where: { id }, data });
    expect(await lateAnswer(input, () => set({ stock: 1 }))).toEqual({
      code: 'OUT_OF_STOCK',
      details: { name, count: 1 },
    });
    await set({ stock: 10 });
    expect(await lateAnswer(input, () => set({ archivedAt: NOW }))).toEqual({
      code: 'NOT_AVAILABLE',
      details: { name },
    });
    await set({ archivedAt: null });
    for (const box of boxes) expect(await stockOf(box)).toBe(10);
    await nothingHappened();
  }
});

test('the last place, the last use of a code and the time itself, gone in the last moment', async () => {
  const box = await givenItem(100);
  const omar = (more: Partial<PlaceOrderInput> = {}) => placed([line(box)], { contact: OMAR, ...more });
  await givenCode('LAST', { usageLimit: 1 });
  const window = { where: { id: 'afternoon' } };
  await db.timeWindow.update({ ...window, data: { maxOrders: 1 } });

  expect(await lateAnswer(await orderInput([line(box)]), omar)).toEqual({ code: 'SLOT_FULL' });
  await db.timeWindow.update({ ...window, data: { maxOrders: null } });
  const input = await orderInput([line(box)], { code: 'LAST' });
  expect(await lateAnswer(input, () => omar({ code: 'LAST' }))).toEqual({ code: 'CODE_LIMIT' });
  const drop = () => db.timeWindow.delete(window);
  expect(await lateAnswer(await orderInput([line(box)]), drop)).toEqual({ code: 'SLOT_UNAVAILABLE' });
  // Only the two orders of the other one are there
  expect([await stockOf(box), await db.order.count(), await db.customer.count()]).toEqual([8, 2, 1]);
});

test('T11: the same order arrives twice, also for the last box: one order, and both hear of it', async () => {
  for (const stock of [1, 10]) {
    const box = await givenItem(100, { stock });
    const input = await orderInput([line(box)]);
    let first: Awaited<ReturnType<typeof placeOrder>> | undefined;
    const second = await placeOrder(
      late(async () => {
        first = await placeOrder(db, input, { now: NOW });
      }),
      input,
      { now: NOW },
    );
    if (!first?.ok) throw new Error('refused');
    expect(second).toEqual(ok({ ...first.data, isOld: true }));
    expect(await stockOf(box)).toBe(stock - 1);
  }
});
