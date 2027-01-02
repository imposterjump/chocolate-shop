import { env } from '@/lib/env';
import { newKey } from '@/lib/key';
import { db } from '@/server/db';
import { getTimes } from '@/server/queries/times';
import { placeOrder } from '@/server/services/orders';
import { quoteCart } from '@/server/services/quote';

// The second half of load.mjs: orders, evenly over the time, for a chocolate of their own, of which there are too few
// boxes for one in four. It stands in the shop as long as this runs, and no other stock is touched. Afterwards
// everything is as before

if (env.APP_ENV === 'production') {
  console.error('This is the real shop. Nobody tries out orders here.');
  process.exit(1);
}

const [seconds, COUNT] = [Number(process.argv[2] ?? 60), Number(process.argv[3] ?? 200)];
const now = new Date();
const slug = 'load-test';
const mine = { startsWith: 'load', endsWith: '@example.com' };
/** Also what a run has left that was broken off. */
async function cleanUp() {
  await db.order.deleteMany({ where: { contactEmail: mine } });
  await db.customer.deleteMany({ where: { email: mine } });
  await db.product.deleteMany({ where: { slug } });
}

await cleanUp();
const texts = { nameEn: 'Load', nameAr: 'Load', descriptionEn: '', descriptionAr: '' };
const item = await db.product.create({
  data: { ...texts, slug, priceFils: 10_000, stock: Math.round(COUNT * 0.75), isVisible: true },
});
const branch = await db.branch.findFirst({ where: { isActive: true } });
const times = (await getTimes(now)).delivery.days.flatMap(({ day, closed, windows }) =>
  windows.flatMap(({ id, from, until, reason }) =>
    closed || reason ? [] : [{ when: { day, windowId: id }, timeSeen: { from, until } }],
  ),
);

async function order(n: number) {
  const time = times[n % times.length];
  if (!time) throw new Error('The shop has no times for deliveries.');
  const isPickup = branch !== null && n % 2 === 1;
  const lines = [{ id: newKey(), productId: item.id, quantity: 1, extras: [] }];
  const contact = { name: 'Load', email: `load${n}@example.com`, phone: `+97155${1_000_000 + n}` };
  const began = performance.now();
  const { totalFils } = await quoteCart(db, lines, { isPickup, now });
  const to = isPickup ? { branchId: branch.id } : ({ emirate: 'DUBAI', area: 'Load', line: 'Load' } as const);
  const rest = { payment: 'CASH', locale: 'en', totalSeenFils: totalFils } as const;
  const answer = await placeOrder(db, { key: newKey(), lines, contact, to, ...time, ...rest }, { now });
  return { ms: performance.now() - began, result: answer.ok ? 'placed' : answer.error.code };
}

try {
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const answers = await Promise.all(
    Array.from({ length: COUNT }, async (_, n) => {
      await wait((n * seconds * 1000) / COUNT);
      return order(n).catch((error: Error) => ({ ms: 0, result: error.message.split('\n').at(-1) ?? 'broken' }));
    }),
  );
  const sorted = answers.map(({ ms }) => Math.round(ms)).toSorted((a, b) => a - b);
  const counts: Record<string, number> = {};
  for (const { result } of answers) counts[result] = (counts[result] ?? 0) + 1;
  const said = Object.entries(counts).map(([result, count]) => `${count} ${result}`);
  console.log(
    `Orders: ${said.join(', ')} · 50% ${sorted[Math.floor(COUNT / 2)]} ms · 95% ${sorted[Math.floor(COUNT * 0.95)]} ms · longest ${sorted.at(-1)} ms`,
  );
  const isRight = Object.keys(counts).every((result) => result === 'placed' || result === 'OUT_OF_STOCK');
  if (!isRight || (counts.placed ?? 0) !== Math.min(item.stock, COUNT)) process.exitCode = 1;
} finally {
  await cleanUp();
  await db.$disconnect();
}
