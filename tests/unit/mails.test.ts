import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { atDubai } from '@/lib/dates';
import { orderMail, passwordMail } from '@/server/notifications/messages';
import type { FullOrder } from '@/server/queries/orders';
import type { Message } from '@/server/rules/messages';

// Every email in both languages. `npm run mails` runs this file, and shots/mails/ holds them afterwards to look at

const NOW = atDubai('2026-12-30', 12 * 60);
const SHOP = { nameEn: 'LAYL', nameAr: 'ليل', phone: '+97142345678' };
const NOBODY = { id: '', orderId: '', productId: null, product: null, orderItemId: '', extraId: null };

/** A present with everything that can be written, paid in cash by the person who receives it. */
const GIFT = {
  id: 'one',
  number: 481042,
  token: 'secret',
  status: 'NEW',
  locale: 'en',
  dueFrom: atDubai('2026-12-31', 16 * 60),
  dueUntil: atDubai('2026-12-31', 19 * 60),
  branchId: null,
  branch: null,
  contactName: 'Sara <b>Ahmed</b>',
  contactEmail: 'sara@example.com',
  contactPhone: '+971501234560',
  recipientName: 'لينا حداد',
  recipientPhone: '+971551234562',
  emirate: 'SHARJAH',
  area: 'Al Majaz',
  addressLine: 'Tower 3, "The View", 1204',
  driverNote: null,
  paymentMethod: 'CASH',
  paymentStatus: 'UNPAID',
  subtotalFils: 38_000,
  discountCode: 'LAYL10',
  discountFils: 3_800,
  deliveryFeeFils: 2_000,
  totalFils: 36_200,
  vatFils: 0,
  vatRateBps: 0,
  events: [],
  payments: [],
  items: [
    {
      ...NOBODY,
      nameEn: 'The Evening Box',
      nameAr: 'علبة المساء',
      quantity: 2,
      unitPriceFils: 16_500,
      lineTotalFils: 38_000,
      inscription: 'لينا & Omar',
      extras: [
        { ...NOBODY, nameEn: 'Gift ribbon', nameAr: 'شريط هدية', priceFils: 1_000, text: null },
        { ...NOBODY, nameEn: 'Greeting card', nameAr: 'بطاقة تهنئة', priceFils: 1_500, text: 'With <love>' },
      ],
    },
  ],
} as unknown as FullOrder;
const PICKUP = {
  ...GIFT,
  branchId: 'quoz',
  branch: {
    nameEn: 'Al Quoz',
    nameAr: 'القوز',
    addressEn: 'Street 12, Al Quoz, Dubai',
    addressAr: 'شارع 12، القوز، دبي',
  },
  recipientName: null,
  recipientPhone: null,
  deliveryFeeFils: 0,
  totalFils: 34_200,
} as FullOrder;
const PAID = { ...GIFT, paymentMethod: 'CARD', paymentStatus: 'PAID', payments: [{ status: 'PAID' }] } as FullOrder;

const ALL: [string, Message, FullOrder][] = [
  ['received', 'received', GIFT],
  ['received-pickup', 'received', PICKUP],
  ['way', 'way', GIFT],
  ['ready', 'ready', PICKUP],
  ['delivered', 'delivered', GIFT],
  ['picked-up', 'pickedUp', PICKUP],
  ['cancelled', 'cancelled', PAID],
  ['time', 'time', GIFT],
  ['time-pickup', 'time', PICKUP],
  ['team', 'team', GIFT],
  ['team-pickup', 'team', PICKUP],
];
const LOCALES = ['en', 'ar'] as const;
mkdirSync('shots/mails', { recursive: true });
const keep = (name: string, mail: { html: string; text: string }) => {
  writeFileSync(`shots/mails/${name}.html`, mail.html);
  writeFileSync(`shots/mails/${name}.txt`, mail.text);
};

test.each(LOCALES)('every message about an order has its number, time and link (%s)', async (locale) => {
  for (const [name, message, order] of ALL) {
    const mail = await orderMail(message, order, { shop: SHOP, locale, now: NOW });
    keep(`${name}-${locale}`, mail);
    const link = message === 'team' ? `/${locale}/admin/orders/481042` : `/${locale}/orders/secret`;
    const isOver = message === 'delivered' || message === 'pickedUp' || message === 'cancelled';
    const time =
      locale === 'ar'
        ? 'الخميس،\u00a031\u00a0ديسمبر بين 4\u00a0م و7\u00a0م'
        : 'Thursday,\u00a031\u00a0December between 4\u00a0pm and 7\u00a0pm';
    for (const body of [mail.html, mail.text]) {
      expect(body, name).toContain('481042');
      // Not what has arrived or was cancelled: there is nothing to wait for any more
      expect(body.includes(time), name).toBe(!isOver);
      expect(body, name).toContain(link);
      expect(body, name).not.toMatch(/undefined|null|\[object|\{\w+\}/);
    }
    if (message === 'cancelled') expect(mail.text).not.toContain('Street'); // and it goes nowhere
    expect(mail.subject).toContain('481042');
    expect(/\d (AED|درهم)/.test(mail.subject), name).toBe(message === 'team'); // a locked phone shows it to everybody
    expect(mail.html).toContain(`<html lang="${locale}" dir="${locale === 'ar' ? 'rtl' : 'ltr'}">`);
    expect(mail.html).not.toMatch(/<img|src=|@import|url\(/); // nothing is loaded from outside
  }
});

test('what somebody typed is text, never HTML', async () => {
  const { html, text } = await orderMail('received', GIFT, { shop: SHOP, locale: 'en', now: NOW });
  expect(html).toContain('Hello Sara,');
  expect(html).toContain('With &lt;love&gt;');
  expect(html).toContain('لينا &amp; Omar');
  expect(html).toContain('Tower 3, &quot;The View&quot;, 1204');
  expect(html).not.toMatch(/<b>|<love>/);
  expect(text).toContain('On the card: \u2068With <love>\u2069');
  expect(text).not.toMatch(/<bdi|&amp;|&lt;/);
  const strange = { ...GIFT, contactName: '<b>Sara</b>' };
  expect((await orderMail('way', strange, { shop: SHOP, locale: 'en', now: NOW })).html).toContain('&lt;b&gt;Sara');
});

const words = async (message: Message, order: FullOrder) =>
  (await orderMail(message, order, { shop: SHOP, locale: 'en', now: NOW })).text;

test('who pays what, and what happens with money that was paid', async () => {
  expect(await words('way', GIFT)).toContain('Our driver collects 362 AED in cash from لينا حداد.');
  expect(await words('way', { ...GIFT, recipientName: null })).toContain('Please have 362 AED ready in cash.');
  expect(await words('way', PAID)).not.toMatch(/collects|ready in cash/);
  expect(await words('ready', PICKUP)).toContain('waiting for you at our Al Quoz branch.');
  expect(await words('ready', PICKUP)).toContain('Please pay 342 AED there in cash.');
  expect(await words('cancelled', PAID)).toContain('We will give your money back.');
  const back = { ...PAID, paymentStatus: 'REFUNDED', payments: [{ status: 'REFUNDED' }] } as FullOrder;
  for (const order of [GIFT, back]) {
    const text = await words('cancelled', { ...order, status: 'CANCELLED' });
    expect(text).not.toMatch(/money back|Cash on delivery|Card, not paid|Paid by card/);
  }
  expect(await words('received', PICKUP)).toContain('You can pick up your order tomorrow between');
  expect(await words('received', PICKUP)).toContain('Street 12, Al Quoz, Dubai');
  expect(await words('received', PICKUP)).toMatch(/Open the map: https:\/\/\S+Al%20Quoz/);
  expect(await words('received', { ...PICKUP, totalFils: 0 })).toContain('Total: Free');
});

test.each(LOCALES)('the two for the team have their link (%s)', async (locale) => {
  for (const message of ['invite', 'password'] as const) {
    const link = `http://localhost:3000/api/auth/reset-password/abc?callbackURL=/${locale}/admin/reset&x=1`;
    const mail = await passwordMail(message, { name: 'Mona', link }, { shop: SHOP, locale });
    keep(`${message}-${locale}`, mail);
    expect(mail.html).toContain(`href="${link.replace('&', '&amp;')}"`);
    expect(mail.text).toContain(link);
    expect(mail.text).toContain('Mona');
    // Whoever is new learns where to sign in later: the link itself works only once
    expect(new RegExp(`: \\S+/${locale}/admin$`, 'm').test(mail.text)).toBe(message === 'invite');
  }
});
