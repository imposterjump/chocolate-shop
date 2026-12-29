import type { Emirate, OrderStatus } from '@/generated/prisma/enums';
import { addDays, atDubai, dubaiDay } from '@/lib/dates';
import { newKey } from '@/lib/key';
import { STOCK_MAX } from '@/lib/limits';
import type { Actor, PlaceOrderInput } from '@/lib/types';
import { db } from '@/server/db';
import { getWindows } from '@/server/queries/times';
import { placeOrder } from '@/server/services/orders';
import { record, startPayment } from '@/server/services/payments';
import { quoteCart } from '@/server/services/quote';
import { cancelByCustomer, changeStatus } from '@/server/services/status';
import { CLIENTS, ITEMS } from './sample-data';

// About 40 orders of the last 30 days, for the pages of the team. They go the way of every real order, only at another time.

const HOUR = 3_600_000;
const STEPS = ['PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;

type Plan = {
  /** For which time, counted from now: 0 is the running or the next one, -1 the last one that is over */
  due: number;
  /** How far it has come. Without it nobody has begun */
  to?: (typeof STEPS)[number] | 'CANCELLED';
  /** "Nobody was at home": it goes back, and comes at this time */
  again?: number;
  by?: 'CUSTOMER';
  payment?: 'CARD';
  branch?: number;
  isGift?: boolean;
  code?: string;
};

/** Everything that the team can meet. Before them comes one order for each of the last days, all delivered. */
const RUNNING: Plan[] = [
  { due: -14, to: 'CANCELLED', by: 'CUSTOMER' },
  { due: -2, to: 'OUT_FOR_DELIVERY', again: 3 }, // a new time
  { due: -1, to: 'PREPARING' }, // late
  { due: 0, to: 'OUT_FOR_DELIVERY', payment: 'CARD' },
  { due: 0, to: 'PREPARING', isGift: true },
  { due: 1, to: 'OUT_FOR_DELIVERY', branch: 0 }, // waits at the branch
  { due: 2 },
  { due: 4, branch: 1, payment: 'CARD' },
  { due: 5, to: 'CANCELLED', payment: 'CARD' }, // the money has to go back
  { due: 6, isGift: true, payment: 'CARD' },
  { due: 7, code: 'WELCOME10' },
  { due: 9 },
];

const PLACES: [Emirate, string, string][] = [
  ['DUBAI', 'Al Safa', 'Street 12, Villa 3'],
  ['DUBAI', 'الخليج التجاري', 'برج المدار، الطابق 14، شقة 1403'],
  ['SHARJAH', 'Al Majaz', 'Building 7, Flat 21'],
  ['DUBAI', 'Jumeirah', 'Beach Road, Villa 48, the white gate beside the pharmacy'],
  ['AJMAN', 'الجرف', 'شارع 8، بيت 5'],
];

/** The same ones every time. A whole number from 0, always below `end`. */
let seed = 11;
function random(end: number) {
  seed = (seed * 48_271) % 2_147_483_647;
  return seed % end;
}

export async function addOrders(now: Date) {
  const items = await db.product.findMany({ where: { slug: { in: ITEMS.map(({ slug }) => slug) } } });
  const extras = await db.extra.findMany({ orderBy: { position: 'asc' } });
  const branches = await db.branch.findMany({ orderBy: { position: 'asc' } });
  const owner = await db.user.findFirstOrThrow({ where: { role: 'owner' } });
  const team: Actor = { type: 'TEAM', userId: owner.id };

  const windows = (await getWindows()).toSorted((a, b) => a.startMinute - b.startMinute);
  const times = Array.from({ length: 50 }, (_, n) => addDays(dubaiDay(now), n - 35)).flatMap((day) =>
    windows.map(({ id, startMinute, endMinute }) => ({
      when: { day, windowId: id },
      timeSeen: { from: atDubai(day, startMinute), until: atDubai(day, endMinute) },
    })),
  );
  const next = times.findIndex(({ timeSeen }) => timeSeen.until > now);
  const timeOf = (due: number) => {
    const time = times[next + due];
    if (!time) throw new Error('The shop has no times for deliveries.');
    return time;
  };

  /** Placed a day or two before its time, and not in the future. */
  const placedAt = (due: number) => {
    const hoursAhead = 25 + random(30);
    return new Date(
      Math.min(timeOf(due).timeSeen.from.getTime() - hoursAhead * HOUR, now.getTime() - random(3) * HOUR),
    );
  };

  const cart = (isGift = false): PlaceOrderInput['lines'] => {
    const [first, second] = [random(items.length), 1 + random(items.length - 1)];
    const boxes = [items[first], ...(random(3) === 0 ? [items[(first + second) % items.length]] : [])];
    return boxes.flatMap((item, n) => {
      if (!item) return [];
      const gift = extras.map(({ id, promptEn }) => ({
        extraId: id,
        text: promptEn ? 'Happy birthday, Lina!' : undefined,
      }));
      const isNamed = isGift && n === 0;
      return {
        id: newKey(),
        productId: item.id,
        quantity: isNamed ? 1 : 1 + random(3),
        inscription: isNamed && item.hasPlaque ? 'Lina' : undefined,
        extras: isNamed ? gift : [],
      };
    });
  };

  async function add(plan: Plan, n: number) {
    const at = placedAt(plan.due);
    const client = CLIENTS[n % CLIENTS.length] ?? CLIENTS[0];
    const [emirate, area, line] = PLACES[n % PLACES.length] ?? ['DUBAI', '', ''];
    const branch = plan.branch === undefined ? undefined : branches[plan.branch];
    const lines = cart(plan.isGift);
    const { code, payment = 'CASH' } = plan;
    const who = { phone: client.phone, email: client.email };
    const quote = await quoteCart(db, lines, { isPickup: branch !== undefined, code, now: at, ...who });
    const input: PlaceOrderInput = {
      key: newKey(),
      lines,
      code,
      totalSeenFils: quote.totalFils,
      ...timeOf(plan.due),
      to: branch
        ? { branchId: branch.id }
        : { emirate, area, line, note: n % 7 ? undefined : 'Please call when you are close' },
      contact: {
        ...who,
        name: client.locale === 'ar' ? client.nameAr : client.nameEn,
        recipient: plan.isGift ? { name: 'Lina Haddad', phone: '+971501234562' } : undefined,
      },
      payment,
      locale: client.locale,
    };
    const placed = await placeOrder(db, input, { now: at });
    if (!placed.ok) throw new Error(`A sample order was refused: ${JSON.stringify(placed.error)}`);
    const { orderId, token } = placed.data;

    if (payment === 'CARD') {
      await startPayment(db, token, at);
      const { provider, providerRef: ref, amountFils } = await db.payment.findFirstOrThrow({ where: { orderId } });
      await db.$transaction((tx) => record(tx, { provider, ref, amountFils, result: 'PAID', now: at }));
    }
    if (plan.by) return cancelByCustomer(db, token, new Date(at.getTime() + HOUR));

    let expected: OrderStatus = 'NEW';
    const from = timeOf(plan.due).timeSeen.from.getTime();
    const move = async (to: OrderStatus, time: number, when?: PlaceOrderInput['when']) => {
      const moment = new Date(Math.max(at.getTime(), Math.min(time, now.getTime())));
      const answer = await changeStatus(db, { orderId, expected, to, by: team, when, now: moment });
      if (!answer.ok) throw new Error(`A sample order did not move on: ${JSON.stringify(answer.error)}`);
      expected = to;
    };
    if (plan.to === 'CANCELLED') return move('CANCELLED', now.getTime());
    const steps = plan.to ? STEPS.slice(0, STEPS.indexOf(plan.to) + 1) : [];
    for (const [step, to] of steps.entries()) await move(to, from + (step - 1) * 2 * HOUR);
    if (plan.again !== undefined) await move('PREPARING', now.getTime(), timeOf(plan.again).when);
  }

  const past = Array.from({ length: 28 }, (_, n): Plan => {
    return {
      due: -8 - 4 * n - random(4),
      to: 'DELIVERED',
      payment: random(2) ? 'CARD' : undefined,
      isGift: n % 5 === 0,
    };
  });
  const plans = [...past, ...RUNNING].toSorted((a, b) => a.due - b.due);

  // They were sold in another time: what is in stock now stays as it is
  await db.product.updateMany({ where: { id: { in: items.map(({ id }) => id) } }, data: { stock: STOCK_MAX } });
  try {
    for (const [n, plan] of plans.entries()) await add(plan, n);
  } finally {
    for (const { id, stock } of items) await db.product.update({ where: { id }, data: { stock } });
  }
  return plans.length;
}
