import { afterAll, beforeEach, expect, test, vi } from 'vitest';
import { IN_TEN_MINUTES } from '@/lib/limits';
import type { CartLine, Quote } from '@/lib/types';
import { getQuote } from '@/server/actions/cart';
import { db } from '@/server/db';
import { CartLines, quoteCart } from '@/server/services/quote';
import { closeShop, givenCode, givenItem, givenShop, line } from './shop';

const visitor = vi.hoisted(() => ({ address: '198.51.100.7' }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-forwarded-for': visitor.address }) }));

const NOW = new Date('2026-12-28T10:00:00Z');
let ribbon: string;
let card: string;
beforeEach(async () => {
  ({ ribbon, card } = await givenShop());
  await db.rateLimitBucket.deleteMany();
});
afterAll(async () => {
  await closeShop();
  await db.$disconnect();
});

type Context = Partial<Parameters<typeof quoteCart>[2]>;
const quote = (lines: CartLine[], more: Context = {}) => quoteCart(db, lines, { isPickup: false, now: NOW, ...more });
const amounts = ({ itemCount, subtotalFils, discountFils, deliveryFeeFils, totalFils, vatFils }: Quote) =>
  [itemCount, ...[subtotalFils, discountFils, deliveryFeeFils, totalFils, vatFils].map((fils) => fils / 100)].join(' ');

test('the worked examples of REQUIREMENTS 2, out of the database', async () => {
  const [pistachio, evening, raspberry, rose, saffron] = [
    await givenItem(135),
    await givenItem(165),
    await givenItem(140),
    await givenItem(155),
    await givenItem(175),
  ];
  await givenCode('WELCOME10');
  await givenCode('EVENING25', { type: 'FIXED', value: 2500 });
  await givenCode('MUCH', { type: 'FIXED', value: 15000 });
  await givenCode('ATMOST60', { value: 15, maxDiscountFils: 6000 });
  const gift = line(evening, 1, { extras: [{ extraId: ribbon }, { extraId: card, text: 'For you' }] });

  expect(amounts(await quote([line(pistachio, 4)]))).toBe('4 540 0 0 540 25.71');
  expect(amounts(await quote([line(pistachio, 3)]))).toBe('3 405 0 30 435 20.71');
  expect(amounts(await quote([line(evening)]))).toBe('1 165 0 30 195 9.29');
  expect(amounts(await quote([line(evening)], { isPickup: true }))).toBe('1 165 0 0 165 7.86');
  expect(amounts(await quote([gift, line(raspberry)]))).toBe('2 323 0 30 353 16.81');
  expect(amounts(await quote([gift, line(raspberry)], { code: 'welcome10' }))).toBe('2 323 32.25 30 320.75 15.27');
  expect(amounts(await quote([line(evening, 2, { extras: [{ extraId: ribbon }] })]))).toBe('2 350 0 30 380 18.1');
  expect(amounts(await quote([line(saffron, 5)], { code: 'ATMOST60' }))).toBe('5 875 60 0 815 38.81');
  expect(amounts(await quote([line(rose, 2)], { code: 'EVENING25' }))).toBe('2 310 25 30 315 15');
  expect(amounts(await quote([line(pistachio, 2), line(pistachio, 1, { extras: [{ extraId: card }] })]))).toBe(
    '3 413 0 30 443 21.1',
  );
  expect(amounts(await quote([line(pistachio)], { code: 'MUCH' }))).toBe('1 135 135 30 30 1.43');
  expect(amounts(await quote([line(pistachio)], { code: 'MUCH', isPickup: true }))).toBe('1 135 135 0 0 0');
});

test('what everything in it contains: each once, always in the same order', async () => {
  const nuts = await givenItem(165, { allergens: ['NUTS', 'MILK'] });
  const soy = await givenItem(155, { allergens: ['SOY', 'MILK'] });
  expect((await quote([line(soy), line(nuts), line(nuts)])).allergens).toEqual(['MILK', 'NUTS', 'SOY']);
  expect((await quote([])).allergens).toEqual([]);
});

test('how many boxes there really are is told to nobody', async () => {
  const [much, little] = [await givenItem(165, { stock: 500 }), await givenItem(165, { stock: 7 })];
  expect((await quote([line(much), line(little)])).lines.map(({ left }) => left)).toEqual([50, 7]);
});

test('a pickup has no fee, and says what a delivery would cost', async () => {
  const box = await givenItem(165);
  expect(await quote([line(box)], { isPickup: true })).toMatchObject({ deliveryFeeFils: 0, feeIfDeliveredFils: 3000 });
  expect(await quote([line(box, 4)], { isPickup: true })).toMatchObject({ feeIfDeliveredFils: 0 });
  expect(await quote([line(box)])).toMatchObject({
    deliveryFeeFils: 3000,
    feeIfDeliveredFils: 3000,
    itemsUntilFree: 3,
  });
  const gone = await givenItem(165, { stock: 0 });
  expect(await quote([line(gone)])).toMatchObject({ itemCount: 0, totalFils: 0, feeIfDeliveredFils: 3000 });
});

test('names, photo and extras come from the shop, in the order of the owner', async () => {
  const image = { key: 'photo', width: 1, height: 1, blurDataUrl: '', isCutout: true, altEn: '', altAr: '' };
  const box = await givenItem(165, {
    nameEn: 'The Evening Box',
    nameAr: 'علبة المساء',
    images: { create: [{ ...image, key: 'second', position: 1 }, image] },
  });
  const extras = [{ extraId: card, text: 'For you' }, { extraId: ribbon, text: 'no question' }, { extraId: ribbon }];
  const { lines } = await quote([line(box, 2, { inscription: 'سارة', extras })]);
  expect(lines[0]).toMatchObject({
    name: { en: 'The Evening Box', ar: 'علبة المساء' },
    slug: box.slug,
    photo: { key: 'photo', isCutout: true },
    inscription: 'سارة',
    extras: [
      { extraId: ribbon, text: undefined },
      { extraId: card, text: 'For you' },
    ],
    extraNames: [{ name: { en: 'Gift ribbon', ar: 'شريط هدية' }, priceFils: 1000 }, { name: { en: 'Card' } }],
    unitFils: 18300,
    lineFils: 36600,
    left: 10,
  });
});

test('T14: two lines of the same item share the stock in the order of the cart', async () => {
  const box = await givenItem(100, { stock: 1 });
  const [first, second] = [line(box), line(box, 1, { inscription: 'Sara' })];
  const one = await quote([first, second]);
  expect(one.problems).toEqual([{ lineId: second.id, code: 'OUT_OF_STOCK', left: 0 }]);
  expect(one).toMatchObject({ itemCount: 1, subtotalFils: 10000 });

  await db.product.update({ where: { id: box.id }, data: { stock: 4 } });
  const [a, b, c] = [line(box, 3), line(box, 2), line(box)];
  const { problems, itemCount } = await quote([a, b, c]);
  expect(problems).toEqual([
    { lineId: b.id, code: 'OUT_OF_STOCK', left: 1 }, // "Take 1" solves it
    { lineId: c.id, code: 'OUT_OF_STOCK', left: 0 },
  ]);
  expect(itemCount).toBe(5); // too few left counts as wanted, the customer decides. Nothing left counts as nothing
});

test('hidden, removed and unknown items', async () => {
  const [hidden, removed, there] = [
    await givenItem(100, { isVisible: false }),
    await givenItem(100, { archivedAt: NOW }),
    await givenItem(100),
  ];
  const lines = [line(hidden), line(removed), line({ id: 'nobody-knows' }), line(there)];
  const answer = await quote(lines);
  expect(answer.lines.map(({ id }) => id)).toEqual([lines[0]?.id, lines[1]?.id, lines[3]?.id]);
  expect(answer.problems).toEqual([
    { lineId: lines[0]?.id, code: 'NOT_AVAILABLE' },
    { lineId: lines[1]?.id, code: 'NOT_AVAILABLE' },
  ]);
  expect(answer).toMatchObject({ itemCount: 1, subtotalFils: 10000, deliveryFeeFils: 3000 });
  expect(answer.lines.map(({ lineFils }) => lineFils)).toEqual([0, 0, 10000]);
  expect(await quote([line(hidden)])).toMatchObject({ itemCount: 0, totalFils: 0 });
});

test('an extra that was switched off is named, costs nothing, and is not a changed price as well', async () => {
  const box = await givenItem(100);
  await db.extra.update({ where: { id: ribbon }, data: { isAvailable: false } });
  const gift = line(box, 1, { extras: [{ extraId: ribbon }, { extraId: card }, { extraId: 'gone' }], seenFils: 11800 });
  const answer = await quote([gift]);
  expect(answer.problems).toEqual([{ lineId: gift.id, code: 'NOT_AVAILABLE', extraId: ribbon }]);
  expect(answer.lines[0]).toMatchObject({ unitFils: 10800, extraNames: [{ extraId: ribbon }, { extraId: card }] });

  await db.product.update({ where: { id: box.id }, data: { priceFils: 20000 } }); // but this has to be said too
  expect((await quote([gift])).problems).toEqual([
    { lineId: gift.id, code: 'NOT_AVAILABLE', extraId: ribbon },
    { lineId: gift.id, code: 'PRICE_CHANGED', wasFils: 11800, nowFils: 20800 },
  ]);
  expect((await quote([{ ...gift, seenFils: 20800 }])).problems).toHaveLength(1); // and only once
});

test('a price that changed is reported as long as the browser has seen another one', async () => {
  const box = await givenItem(165);
  const seen = line(box, 2, { seenFils: 15500 });
  expect((await quote([seen])).problems).toEqual([
    { lineId: seen.id, code: 'PRICE_CHANGED', wasFils: 15500, nowFils: 16500 },
  ]);
  expect((await quote([{ ...seen, seenFils: 16500 }, line(box)])).problems).toEqual([]);
});

test('a name on an item without a plaque is dropped', async () => {
  const { lines } = await quote([line(await givenItem(100, { hasPlaque: false }), 1, { inscription: 'Sara' })]);
  expect(lines[0]?.inscription).toBeUndefined();
});

test('without a tax number there is no VAT, and a paused shop still says what it costs', async () => {
  await givenShop({ trn: null, acceptingOrders: false });
  const answer = await quote([line(await givenItem(165))]);
  expect(answer).toMatchObject({ vatFils: 0, vatRateBps: 0, totalFils: 19500, paused: true });
});

test('a code that does not count gives its reason and no discount, the cart stays as it is', async () => {
  const cart = [line(await givenItem(100))];
  await givenCode('BIG', { minSubtotalFils: 15000 });
  expect(await quote(cart)).toMatchObject({ code: null });
  expect(await quote(cart, { code: ' nothing ' })).toMatchObject({
    code: { code: 'NOTHING', failure: { code: 'CODE_UNKNOWN' } },
    discountFils: 0,
    totalFils: 13000,
  });
  expect((await quote(cart, { code: 'big' })).code).toEqual({
    code: 'BIG',
    failure: { code: 'CODE_MIN_SUBTOTAL', details: { minFils: 15000, missingFils: 5000 } },
  });
});

test('codes cannot be found by trying. Whoever only orders does not notice', async () => {
  const cart = { lines: [line(await givenItem(100))], isPickup: false };
  await givenCode('RIGHT');
  const right = async () => {
    const answer = await getQuote({ ...cart, code: 'RIGHT' });
    return answer.ok ? { ...answer.data.code?.failure, discount: answer.data.discountFils } : answer.error;
  };
  const max = IN_TEN_MINUTES.codeAddress * 100; // on this PC
  await getQuote({ ...cart, code: 'WRONG' });
  await right();
  expect(await db.rateLimitBucket.findMany()).toMatchObject([{ count: 1 }]); // only the one that does not exist
  await db.rateLimitBucket.updateMany({ data: { count: max - 1 } });
  expect(await right()).toEqual({ discount: 1000 });

  // One try is left. Many at once are not let through either, and the right one is not told from the others
  const wrong = Array.from({ length: 30 }, () => getQuote({ ...cart, code: 'WRONG' }));
  const burst = await Promise.all([...wrong, getQuote({ ...cart, code: 'RIGHT' })]);
  const answers = burst.map((answer) => (answer.ok ? answer.data.code?.failure?.code : answer.error.code));
  expect(answers.toSorted()).toEqual(['CODE_UNKNOWN', ...Array.from({ length: 30 }, () => 'RATE_LIMITED')]);
  expect(await right()).toEqual({ code: 'RATE_LIMITED', discount: 0 });
  expect(await getQuote(cart)).toMatchObject({ ok: true, data: { code: null } });
  visitor.address = '203.0.113.9, 198.51.100.8'; // another one. The first value is made up
  expect(await right()).toEqual({ discount: 1000 });
  visitor.address = '1.2.3.4, 198.51.100.7';
  expect(await right()).toMatchObject({ code: 'RATE_LIMITED' });
});

test('a code of an account counts for its owner alone', async () => {
  const box = await givenItem(100);
  const { id: discountCodeId } = await givenCode('OMAR', { assignedOnly: true });
  const omar = await db.customer.create({
    data: { name: 'Omar', email: 'omar@example.com', codes: { create: { discountCodeId } } },
  });
  const sara = await db.customer.create({ data: { name: 'Sara', email: 'sara@example.com' } });
  expect(await quote([line(box)], { code: 'OMAR', customerId: omar.id })).toMatchObject({ discountFils: 1000 });
  for (const who of [{ customerId: sara.id }, { email: omar.email }, {}]) {
    const answer = await quote([line(box)], { code: 'OMAR', ...who });
    expect(answer).toMatchObject({ discountFils: 0, code: { failure: { code: 'CODE_NOT_YOURS' } } });
  }
  // Who somebody is, no browser can say by itself
  const claimed = { lines: [line(box)], isPickup: false, code: 'OMAR', customerId: omar.id, email: omar.email };
  expect(await getQuote(claimed)).toMatchObject({ data: { code: { failure: { code: 'CODE_NOT_YOURS' } } } });
});

test('uses are counted per person, by account, mobile or email, and a cancelled order frees them', async () => {
  const box = await givenItem(100);
  const { id: discountCodeId } = await givenCode('ONCE', { usageLimit: 2 });
  const sara = { email: 'sara@example.com', phone: '+971501234567' };
  const { id: customerId } = await db.customer.create({ data: { name: 'Sara', ...sara } });
  const order = (number: number) =>
    db.order.create({
      data: {
        token: `token ${number}`,
        idempotencyKey: `key ${number}`,
        customerId,
        status: 'NEW',
        locale: 'en',
        contactName: 'Sara',
        contactEmail: sara.email,
        contactPhone: sara.phone,
        emirate: 'DUBAI',
        area: 'Marina',
        addressLine: 'Street 1',
        dueFrom: NOW,
        dueUntil: NOW,
        subtotalFils: 0,
        discountCodeId,
        deliveryFeeFils: 0,
        totalFils: 0,
        vatRateBps: 0,
        vatFils: 0,
        paymentMethod: 'CASH',
      },
    });
  const failure = async (who: Context) => (await quote([line(box)], { code: 'ONCE', ...who })).code?.failure?.code;
  const first = await order(1);
  for (const who of [{ customerId }, { phone: sara.phone }, { email: sara.email }]) {
    expect(await failure(who)).toBe('CODE_USED');
  }
  expect(await failure({})).toBeUndefined();
  expect(await failure({ email: 'lina@example.com', phone: '+971500000000' })).toBeUndefined();
  await order(2);
  expect(await failure({ email: 'lina@example.com' })).toBe('CODE_LIMIT');
  await db.order.update({ where: { id: first.id }, data: { status: 'CANCELLED' } });
  expect(await failure({ email: 'lina@example.com' })).toBeUndefined();
});

test('the action takes whatever a browser has kept: a broken line is left out, the others stay', async () => {
  const box = await givenItem(100);
  const good = line(box, 2, { inscription: 'Sara 🎂' });
  const broken = [
    null,
    'a text',
    { ...good, quantity: 0 },
    { ...good, quantity: 51 },
    { ...good, quantity: 1.5 },
    { ...good, productId: "' OR 1=1" },
    { ...good, inscription: 'a'.repeat(201) },
    { ...good, extras: [{ extraId: card, text: 'a'.repeat(201) }] },
    { ...good, seenFils: -1 },
  ];
  const answer = await getQuote({ lines: [...broken, good] as CartLine[], isPickup: false });
  expect(answer).toMatchObject({ ok: true, data: { itemCount: 2, lines: [{ id: good.id, inscription: 'Sara' }] } });
  expect(CartLines.parse([{ ...good, inscription: '🎂' }])[0]?.inscription).toBeUndefined();

  const refused = { ok: false, error: { code: 'VALIDATION' } };
  expect(await getQuote({ lines: Array.from({ length: 31 }, () => good), isPickup: false })).toMatchObject(refused);
  expect(await getQuote({ lines: 'nothing' as never, isPickup: false })).toMatchObject(refused);
  expect(await getQuote({ lines: [], isPickup: false })).toMatchObject({ ok: true, data: { totalFils: 0, lines: [] } });
});
