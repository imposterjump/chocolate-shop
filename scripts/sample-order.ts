import type { Prisma } from '@/generated/prisma/client';
import { env } from '@/lib/env';
import { db } from '@/server/db';

// Prints the links of orders for pages.mjs, which looks at the pages that have a secret address. They are copies of
// sample orders in every state a page can show. No stock is touched, and no place of a time is taken

if (env.APP_ENV === 'production') {
  console.error('This is the real shop. Its orders are nobody’s business.');
  process.exit(1);
}

const now = Date.now();
const hours = (n: number) => new Date(now + n * 60 * 60_000);
const soon = { dueFrom: hours(26), dueUntil: hours(29), timeChangedAt: null };
const branch = await db.branch.findFirstOrThrow({ orderBy: { position: 'asc' } });
const omar = await db.customer.findUnique({ where: { email: 'omar@example.com' }, select: { id: true } });
const none = {
  recipientName: null,
  recipientPhone: null,
  emirate: null,
  area: null,
  addressLine: null,
  driverNote: null,
};
const LONG = 'a.very.long.address.to.see.whether.it.still.fits.on.a.phone@example.com';
const card = { paymentMethod: 'CARD', paymentStatus: 'PAID', paymentExpiresAt: null } as const;

const STATES = {
  placed: { ...soon, status: 'NEW' },
  waiting: { ...soon, ...card, status: 'AWAITING_PAYMENT', paymentStatus: 'UNPAID', paymentExpiresAt: hours(1) },
  late: { status: 'PREPARING', dueFrom: hours(-5), dueUntil: hours(-2) },
  moved: { ...soon, status: 'PREPARING', timeChangedAt: hours(-1) },
  ready: { ...soon, ...card, ...none, status: 'OUT_FOR_DELIVERY', branchId: branch.id, dueFrom: hours(-1) },
  delivered: {
    status: 'DELIVERED',
    deliveredAt: hours(-3),
    dueFrom: hours(-5),
    dueUntil: hours(-2),
    contactEmail: LONG,
  },
  omars: { ...soon, status: 'PREPARING', ...(omar && { customerId: omar.id }) }, // on his account page
  cancelled: { ...soon, ...card, status: 'CANCELLED', cancelledAt: hours(-1) },
} satisfies Record<string, Prisma.OrderUncheckedUpdateInput>;

const sample = { contactEmail: { endsWith: '@example.com' }, NOT: { token: { startsWith: 'a-sample-' } } };
const {
  id: _,
  number: __,
  search: ___, // the database fills it in by itself
  items,
  ...order
} = await db.order.findFirstOrThrow({
  where: {
    ...sample,
    branchId: null,
    recipientName: { not: null },
    items: { some: { extras: { some: { text: { not: null } } } } },
  },
  include: { items: { include: { extras: true } } },
  orderBy: { placedAt: 'asc' },
});
/** The one that waits for its payment runs out after an hour, and what it holds would go back into the stock. */
const copies = (isHeld: boolean) =>
  items.map(({ id: _, orderId: __, productId, extras, ...item }) => ({
    ...item,
    productId: isHeld ? null : productId,
    extras: { create: extras.map(({ id: _, orderItemId: __, ...extra }) => extra) },
  }));

const links: Record<string, string> = { long: LONG };
for (const [name, state] of Object.entries(STATES)) {
  const token = `a-sample-${name}`;
  // The team sees that the customer has not got the email, and the shop has got its own
  const mail = { type: 'NOTIFICATION', by: 'SYSTEM', createdAt: new Date(now + 1000) } as const;
  const events = {
    create: [
      { type: 'STATUS', by: 'CUSTOMER', toStatus: state.status, createdAt: new Date(now) },
      { ...mail, message: 'received', failed: true },
      { ...mail, message: 'team' },
    ],
  } satisfies Prisma.OrderEventCreateNestedManyWithoutOrderInput;
  const paid = 'paymentStatus' in state && state.paymentStatus === 'PAID';
  const free = 'branchId' in state && { deliveryFeeFils: 0, totalFils: order.totalFils - order.deliveryFeeFils };
  const same = { ...order, ...state, ...free, windowId: null, discountCodeId: null, token, idempotencyKey: token };
  const payment = { provider: 'demo', providerRef: token, amountFils: same.totalFils, status: 'PAID' } as const;
  const payments = { create: paid ? [payment] : [] };
  const save = () =>
    db.order.upsert({
      where: { token },
      create: { ...same, items: { create: copies(name === 'waiting') }, events, payments },
      update: { ...state, events: { deleteMany: {}, ...events } },
    });
  const { number } = await save().catch(save); // two tests may ask for them at the same moment
  links[name] = token;
  if (name === 'placed') links.desk = String(number); // the team opens it by its number
}
if (omar) links.client = omar.id;
console.log(JSON.stringify(links));
await db.$disconnect();
