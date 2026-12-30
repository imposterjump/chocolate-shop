import { crc32, inflateRawSync } from 'node:zlib';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { GET } from '@/app/api/export/[type]/route';
import { dubaiDay } from '@/lib/dates';
import { env } from '@/lib/env';
import { db } from '@/server/db';
import { log } from '@/server/log';
import { getFigures } from '@/server/queries/reports';
import { deleteAccount, linkCustomer } from '@/server/services/customers';
import { invite, password, removePeople, signIn } from './people';
import { closeShop, givenCode, givenItem, givenOrder, givenShop, HOME, line, NOW, PICKUP, SARA } from './shop';

// The Excel files of the owner, taken apart again by a reader that knows nothing of the one who wrote them

let cookie = '';
vi.mock('next/headers', () => ({ headers: async () => new Headers({ cookie }) }));
vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));

const cookies = { nobody: '', customer: '', staff: '', owner: '' };
let extras: { ribbon: string; card: string };
beforeAll(async () => {
  await removePeople();
  for (const role of ['customer', 'staff', 'owner'] as const) {
    await invite(`${role}@test.example`, role, password);
    cookies[role] = (await signIn(`${role}@test.example`)).cookie;
  }
});
const told = vi.spyOn(log, 'info').mockImplementation(() => {});
beforeEach(async () => {
  extras = await givenShop();
  cookie = cookies.owner;
  told.mockClear();
});
afterAll(async () => {
  await closeShop();
  await removePeople();
  await db.$disconnect();
});

const get = (type: string, lang = 'en') =>
  GET(new Request(`${env.APP_URL}/api/export/${type}?lang=${lang}`), { params: Promise.resolve({ type }) });

/** By the list at the end, as every program does it. */
function unzip(file: Buffer) {
  const files: Record<string, string> = {};
  const end = file.length - 22;
  let at = file.readUInt32LE(end + 16);
  expect(file.toString('latin1', end, end + 4)).toBe('PK\x05\x06');
  expect(at + file.readUInt32LE(end + 12)).toBe(end);
  while (at < end) {
    const [sum, packed, size] = [16, 20, 24].map((place) => file.readUInt32LE(at + place));
    const start = file.readUInt32LE(at + 42);
    const name = file.toString('utf8', at + 46, at + 46 + file.readUInt16LE(at + 28));
    // What stands in front of the file says the same as the list
    expect(file.subarray(start + 4, start + 30)).toEqual(file.subarray(at + 6, at + 32));
    const from = start + 30 + name.length;
    const text = inflateRawSync(file.subarray(from, from + (packed ?? 0)));
    expect([crc32(text), text.length]).toEqual([sum, size]);
    files[name] = text.toString();
    at += 46 + name.length;
  }
  expect(Object.keys(files)).toHaveLength(file.readUInt16LE(end + 10));
  return files;
}

const plain = (xml = '') =>
  xml.replace(/&(amp|lt|gt|quot);/g, (_, name: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"' })[name] ?? '');
const CELL = /<c r="([A-Z]+)(\d+)" s="(\d)"(?: t="inlineStr"><is><t>(.*?)<\/t><\/is>|><v>(.*?)<\/v>)<\/c>/gs;
/** Every sheet by its name: its rows, each by the titles of the columns. A time is "2026-12-28 14:00". */
async function open(type: string, lang?: string) {
  const files = unzip(Buffer.from(await (await get(type, lang)).arrayBuffer()));
  const book = files['xl/workbook.xml'] ?? '';
  const names = [...book.matchAll(/<sheet name="(.*?)" sheetId="(\d)" r:id="r(\d)"\/>/g)];
  const sheets = names.map(([, name, id]) => {
    const xml = files[`xl/worksheets/sheet${id}.xml`] ?? '';
    const [titles = {}, ...rows] = [...xml.matchAll(/<row r="(\d+)">(.*?)<\/row>/gs)].map(([, row, cells = '']) =>
      Object.fromEntries(
        [...cells.matchAll(CELL)].map(([, column, place, look, text, number]) => {
          expect(place).toBe(row);
          if (text !== undefined) return [column, plain(text)];
          const moment = new Date(Math.round((Number(number) - 25_569) * 1440) * 60_000).toISOString();
          return [column, look === '3' ? moment.slice(0, 16).replace('T', ' ') : Number(number)];
        }),
      ),
    );
    // Without the same area under this name Excel can crash when somebody sorts
    const area = /<autoFilter ref="(.*?)"\/>/.exec(xml)?.[1] ?? '';
    expect(area).toBe(`A1:${Object.keys(titles).at(-1)}${rows.length + 1}`);
    expect(book).toContain(
      `localSheetId="${Number(id) - 1}" hidden="1">'${name}'!${area.replace(/([A-Z]+)/g, '$$$1$$')}<`,
    );
    const byTitle = rows.map((row) =>
      Object.fromEntries(Object.entries(titles).map(([column, title]) => [title, row[column]])),
    );
    return [plain(name), byTitle];
  });
  return Object.fromEntries(sheets) as Record<string, Record<string, string | number | undefined>[]>;
}

test('only the owner gets a file, and nobody keeps a copy on the way', async () => {
  const sentence = 'You are signed out, or your account cannot do this.';
  const { id: by } = await db.user.findUniqueOrThrow({ where: { email: 'owner@test.example' } });
  for (const type of ['orders', 'clients', 'stock']) {
    for (cookie of [cookies.nobody, cookies.customer, cookies.staff]) {
      const refused = await get(type);
      expect([refused.status, await refused.text()], type).toEqual([403, sentence]);
    }
    expect(told).not.toHaveBeenCalled();
    cookie = cookies.owner;
    const { status, headers } = await get(type);
    expect(status, type).toBe(200);
    expect(headers.get('content-disposition')).toBe(`attachment; filename="${type}-${dubaiDay(new Date())}.xlsx"`);
    expect(headers.get('content-type')).toContain('spreadsheetml.sheet');
    expect(headers.get('cache-control')).toBe('no-store');
    expect(told.mock.calls).toEqual([[{ action: 'export', type, by }, 'exported']]); // who took what, and no name
    told.mockClear();
  }
  for (const type of ['codes', 'constructor', '__proto__']) expect((await get(type)).status, type).toBe(404);
});

test('when the database fails, there is a sentence and no half a file', async () => {
  const error = vi.spyOn(log, 'error').mockImplementationOnce(() => {});
  vi.spyOn(db.orderItem, 'findMany').mockRejectedValueOnce(new Error('the database is busy'));
  const answer = await get('orders', 'ar');
  expect([answer.status, await answer.text()]).toEqual([500, 'لم ينجح ذلك. حاول مرة أخرى.']);
  expect([told.mock.calls.length, error.mock.calls.length]).toEqual([0, 1]);
  expect((await open('orders')).Orders).toEqual([]);
});

test('an order with everything, and below it what is in it', async () => {
  const [rose, dates] = [
    await givenItem(100, { nameEn: 'Rose', nameAr: 'ورد' }),
    await givenItem(150, { nameEn: 'Dates', nameAr: 'تمر' }),
  ];
  await givenCode('WELCOME10');
  const lines = [
    line(rose, 2, {
      inscription: 'مبروك',
      extras: [{ extraId: extras.card, text: 'With love' }, { extraId: extras.ribbon }],
    }),
    line(dates),
  ];
  const contact = { ...SARA, recipient: { name: 'Omar', phone: '+971507654321' } };
  const to = { ...HOME, note: 'Ring twice' };
  const { id, number } = await givenOrder(lines, { contact, to, code: 'welcome10' });
  const deliveredAt = new Date('2026-12-29T20:05:59Z'); // after midnight in Dubai
  await db.order.update({ where: { id }, data: { status: 'DELIVERED', paymentStatus: 'PAID', deliveredAt } });

  const { Orders, Chocolates } = await open('orders');
  expect(Orders).toEqual([
    {
      Order: number,
      Placed: '2026-12-28 14:00',
      Status: 'Delivered',
      'Due from': '2026-12-29 16:00',
      'Due until': '2026-12-29 19:00',
      'Delivered or picked up': '2026-12-30 00:05',
      Cancelled: undefined,
      'Delivery or pickup': 'Delivery',
      Branch: undefined,
      Name: 'Sara',
      Mobile: '+971501234567',
      Email: 'sara@example.com',
      'Name of the recipient': 'Omar',
      'UAE mobile of the recipient': '+971507654321',
      Emirate: 'Dubai',
      Area: 'Al Safa',
      'Street, building and flat': 'Street 12, Villa 3',
      'Note for the driver': 'Ring twice',
      Subtotal: 386,
      Discount: 38.5, // in whole coins
      'Discount code': 'WELCOME10',
      'Delivery fee': 30,
      Total: 377.5,
      Sales: 377.5,
      'VAT included': 17.98,
      Payment: 'Cash',
      Paid: 'Yes',
    },
  ]);
  const about = { Order: number, Placed: '2026-12-28 14:00', Status: 'Delivered' };
  expect(Chocolates).toHaveLength(2);
  expect(Chocolates).toEqual(
    expect.arrayContaining([
      {
        ...about,
        Chocolate: 'Rose',
        Boxes: 2,
        'On the plaque': 'مبروك',
        Extras: 'Gift ribbon, Card: With love',
        Price: 100,
        'Extras price': 18,
        Total: 236,
        Sales: 236,
      },
      {
        ...about,
        Chocolate: 'Dates',
        Boxes: 1,
        'On the plaque': undefined,
        Extras: undefined,
        Price: 150,
        'Extras price': 0,
        Total: 150,
        Sales: 150,
      },
    ]),
  );
});

test('a pickup in Arabic, from right to left', async () => {
  const box = await givenItem(100, { nameEn: 'Rose', nameAr: 'ورد' });
  const { id } = await givenOrder([line(box)], { to: PICKUP });
  await db.order.update({ where: { id }, data: { status: 'OUT_FOR_DELIVERY' } });
  const { الطلبات: orders, الشوكولاتة: items } = await open('orders', 'ar');
  expect(orders).toMatchObject([
    { الحالة: 'جاهز للاستلام', 'توصيل أم استلام': 'استلام من الفرع', الفرع: 'القوز', الدفع: 'نقدًا', مدفوع: 'ليس بعد' },
  ]);
  expect(items).toMatchObject([{ الشوكولاتة: 'ورد', السعر: 100 }]);
  const rtl = async (lang: string) => {
    const files = unzip(Buffer.from(await (await get('orders', lang)).arrayBuffer()));
    return [1, 2].map((n) => files[`xl/worksheets/sheet${n}.xml`]?.includes('rightToLeft="1"'));
  };
  expect([await rtl('ar'), await rtl('en')]).toEqual([
    [true, true],
    [false, false],
  ]);
});

test('what is no sale: its total stays, and the column "Sales" adds up to what the dashboard says', async () => {
  const box = await givenItem(100, { stock: 100 });
  await givenOrder([line(box)]);
  const [waiting, cancelled] = [await givenOrder([line(box)]), await givenOrder([line(box)])];
  await db.order.update({ where: { id: waiting.id }, data: { status: 'AWAITING_PAYMENT', paymentMethod: 'CARD' } });
  await db.order.update({ where: { id: cancelled.id }, data: { status: 'CANCELLED' } });
  const { Orders = [], Chocolates = [] } = await open('orders');
  const byStatus = (rows: typeof Orders) => Object.fromEntries(rows.map((row) => [row.Status, [row.Total, row.Sales]]));
  expect(byStatus(Orders)).toEqual({ New: [130, 130], 'Waiting for payment': [130, 0], Cancelled: [130, 0] });
  expect(byStatus(Chocolates)).toEqual({ New: [100, 100], 'Waiting for payment': [100, 0], Cancelled: [100, 0] });
  const { fils } = await getFigures('7', NOW);
  expect(Orders.reduce((sum, { Sales }) => sum + Number(Sales), 0)).toBe(fils / 100);
  // Nobody waits for the cash of a cancelled order any more
  expect(Object.fromEntries(Orders.map(({ Status, Paid }) => [Status, Paid]))).toEqual({
    New: 'Not yet',
    'Waiting for payment': 'Not yet',
    Cancelled: undefined,
  });
});

test('money that came too late stands under "Paid", although its order counts as unpaid', async () => {
  const { id } = await givenOrder([line(await givenItem(100))]);
  const payment = { provider: 'demo', providerRef: 'too late', amountFils: 13_000, status: 'PAID' as const };
  const data = { status: 'CANCELLED', paymentMethod: 'CARD', payments: { create: payment } } as const;
  await db.order.update({ where: { id }, data });
  expect((await open('orders')).Orders).toMatchObject([{ Status: 'Cancelled', Paid: 'Yes', Sales: 0 }]);
  await db.payment.updateMany({ where: { orderId: id }, data: { status: 'REFUNDED' } });
  expect((await open('orders')).Orders).toMatchObject([{ Status: 'Cancelled', Paid: 'Given back' }]);
});

test('when an order was cancelled stands in its own column, and the time that was moved in none', async () => {
  const { id } = await givenOrder([line(await givenItem(100))]);
  const data = {
    status: 'CANCELLED',
    cancelledAt: new Date('2026-12-28T11:30:00Z'),
    timeChangedAt: new Date(),
  } as const;
  await db.order.update({ where: { id }, data });
  expect((await open('orders')).Orders).toMatchObject([
    { Status: 'Cancelled', Cancelled: '2026-12-28 15:30', 'Delivered or picked up': undefined },
  ]);
});

test('what customers type is text, whatever it looks like', async () => {
  const name = '=HYPERLINK("https://evil.example","Sara")';
  const driverNote = '</t></is></c><c r="Z9"><f>1+1</f></c> & &amp;';
  const area = '"Al Safa", <b>2</b> & 3;\t4';
  const broken = 'Villa 3\r\nbell \u0007\u0000\ud800broken 😀';
  const { id } = await givenOrder([line(await givenItem(100))]);
  await db.order.update({
    where: { id },
    data: { contactName: name, area, driverNote, addressLine: broken.replace('\0', '') },
  });
  const { Orders } = await open('orders');
  expect(Orders?.[0]).toMatchObject({ Name: name, Area: area, 'Note for the driver': driverNote });
  expect(Orders?.[0]?.['Street, building and flat']).toMatch(/^Villa 3\r\nbell .?broken 😀$/u);
  const files = unzip(Buffer.from(await (await get('orders')).arrayBuffer()));
  for (const xml of Object.values(files)) expect(xml).not.toMatch(/<f>|[^\P{Cc}\t\n\r]/u);
});

test('clients: what they spent, the guests too, but nobody who has deleted the account', async () => {
  const box = await givenItem(100, { stock: 100 });
  await givenOrder([line(box)]);
  await givenOrder([line(box)]);
  const cancelled = await givenOrder([line(box)]);
  await db.order.update({ where: { id: cancelled.id }, data: { status: 'CANCELLED' } });
  const { user } = await invite('gone@test.example', 'customer');
  await linkCustomer(db, user.id, 'en');
  const { Clients } = await open('clients');
  expect(Clients).toHaveLength(2);
  expect(Clients).toContainEqual({
    Client: 'Sara',
    Email: 'sara@example.com',
    Mobile: '+971501234567',
    'Client since': expect.stringMatching(/^\d{4}-\d\d-\d\d \d\d:\d\d$/),
    Orders: 2,
    Spent: 260,
    'Last order': '2026-12-28 14:00',
  });
  await deleteAccount(db, user.id);
  expect((await open('clients')).Clients?.map(({ Client }) => Client)).toEqual(['Sara']);
});

test('a chocolate that was removed stays in the orders, and in the stock it is not in the shop', async () => {
  const box = await givenItem(100, { nameEn: 'Rose', nameAr: 'ورد', compareAtFils: 12_050, stock: 7, lowStockAt: 3 });
  await givenOrder([line(box, 2)]);
  await db.product.update({ where: { id: box.id }, data: { archivedAt: new Date(), isVisible: false } });
  expect((await open('orders')).Chocolates).toMatchObject([{ Chocolate: 'Rose', Boxes: 2 }]);
  expect((await open('stock')).Stock).toEqual([
    {
      'Name (English)': 'Rose',
      'Name (Arabic)': 'ورد',
      Price: 100,
      'Old price': 120.5,
      'In stock': 5,
      'Warn at': 3,
      'Visible in the shop': 'No',
    },
  ]);
});

test('an order that arrives while the file is written is on neither sheet', async () => {
  const { id } = await givenOrder([line(await givenItem(100))]);
  await db.order.update({ where: { id }, data: { placedAt: new Date(Date.now() + 60_000) } });
  expect(await open('orders')).toEqual({ Orders: [], Chocolates: [] });
});

test('of 1,001 orders none is missing and none comes twice, on both sheets', async () => {
  await givenOrder([line(await givenItem(100))]);
  const [{ search: _, ...order }, item] = [await db.order.findFirstOrThrow(), await db.orderItem.findFirstOrThrow()];
  await db.order.deleteMany();
  const numbers = Array.from({ length: 1001 }, (_, n) => 100_000 + n);
  const own = (n: number) => ({ id: String(n), number: n, token: String(n), idempotencyKey: String(n) });
  await db.order.createMany({ data: numbers.map((n) => ({ ...order, ...own(n) })) });
  await db.orderItem.createMany({ data: numbers.map((n) => ({ ...item, id: String(n), orderId: String(n) })) });
  for (const rows of Object.values(await open('orders'))) expect(rows.map((row) => row.Order).sort()).toEqual(numbers);
});

test('nobody is missing and nobody comes twice, also where one step ends and the next begins', async () => {
  expect((await open('clients')).Clients).toEqual([]);
  const email = (n: number) => `${n}@test.example`;
  const some = (from: number, count: number) =>
    db.customer.createMany({
      data: Array.from({ length: count }, (_, i) => ({ email: email(from + i), name: 'Sara', locale: 'en' as const })),
    });
  await some(0, 1000);
  expect((await open('clients')).Clients).toHaveLength(1000);
  await some(1000, 1);
  const emails = (await open('clients')).Clients?.map((client) => client.Email);
  expect(new Set(emails)).toEqual(new Set(Array.from({ length: 1001 }, (_, n) => email(n))));
  expect(emails).toHaveLength(1001);
});
