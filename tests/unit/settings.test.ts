import { afterEach, expect, test, vi } from 'vitest';
import { fieldsOf, SettingsInput, wrongIn } from '@/lib/settings';

afterEach(() => vi.useRealTimers());

const BRANCH = {
  id: 'b',
  nameEn: 'Al Quoz',
  nameAr: 'القوز',
  addressEn: 'Street 12',
  addressAr: 'شارع 12',
  isActive: true,
};
const EXTRA = {
  id: 'e',
  nameEn: 'Gift ribbon',
  nameAr: 'شريط هدية',
  priceFils: '10',
  promptEn: '',
  promptAr: '',
  isAvailable: true,
};
const time = (from: string, to: string, maxOrders = '') => ({ id: `t${from.slice(0, 2)}`, from, to, maxOrders });

const GOOD: [string, Parameters<typeof wrongIn>[0], object][] = [
  ['nothing', {}, {}],
  ['a fee in coins', { deliveryFeeFils: '٣٠.٢٥' }, { deliveryFeeFils: 3025 }],
  [
    'the largest numbers',
    { deliveryFeeFils: '500', deliveryHoursAhead: '168' },
    { deliveryFeeFils: 50_000, deliveryHoursAhead: 168 },
  ],
  [
    'the smallest numbers',
    { freeDeliveryFromItems: '1', pickupHoursAhead: '0' },
    { freeDeliveryFromItems: 1, pickupHoursAhead: 0 },
  ],
  ['phones', { phone: '+971 4 123 4567', whatsapp: ' ' }, { phone: '+97141234567', whatsapp: null }],
  ['a tax number', { trn: '100 123 456 700 003', licence: ' ' }, { trn: '100123456700003', licence: null }],
  ['a tax number copied with a direction mark', { trn: '\u200e١٠٠123456700003' }, { trn: '100123456700003' }],
  [
    'times, the last one until midnight',
    { windows: [time('19:00', '00:00', '٥'), time('10:00', '19:00')] },
    {
      windows: [
        { id: 't19', startMinute: 1140, endMinute: 1440, maxOrders: 5 },
        { id: 't10', startMinute: 600, endMinute: 1140, maxOrders: null },
      ],
    },
  ],
  ['no times at all', { windows: [] }, { windows: [] }],
  [
    'closed days, in order and once',
    { closedDays: ['2099-02-01', '2099-01-31', '2099-02-01'] },
    { closedDays: ['2099-01-31', '2099-02-01'] },
  ],
  [
    'an extra without a question',
    { extras: [EXTRA] },
    { extras: [{ ...EXTRA, priceFils: 1000, promptEn: null, promptAr: null }] },
  ],
];
test.each(GOOD)('accepted: %s', (_, typed, stored) => {
  expect(wrongIn(typed)).toEqual({});
  expect(SettingsInput.parse(typed)).toEqual(stored);
});

const BAD: [Parameters<typeof wrongIn>[0], Record<string, string>][] = [
  [{ emirates: [] }, { emirates: 'emirates' }],
  [{ deliveryFeeFils: '500.25' }, { deliveryFeeFils: 'fee' }],
  [{ deliveryFeeFils: '30.10' }, { deliveryFeeFils: 'fee' }],
  [{ deliveryFeeFils: '' }, { deliveryFeeFils: 'fee' }],
  [{ freeDeliveryFromItems: '0' }, { freeDeliveryFromItems: 'freeFrom' }],
  [{ freeDeliveryFromItems: '100' }, { freeDeliveryFromItems: 'freeFrom' }],
  [{ deliveryHoursAhead: '169' }, { deliveryHoursAhead: 'ahead' }],
  [{ pickupHoursAhead: '1.5' }, { pickupHoursAhead: 'ahead' }],
  [
    { branches: [BRANCH, { ...BRANCH, nameAr: ' ', addressEn: '' }] },
    { 'branches.1.nameAr': 'needed', 'branches.1.addressEn': 'needed' },
  ],
  [{ windows: [time('', '13:00')] }, { 'windows.0.from': 'clock' }],
  [{ windows: [time('13:00', '13:00')] }, { 'windows.0.to': 'end' }],
  [{ windows: [time('22:00', '01:00')] }, { 'windows.0.to': 'end' }],
  [{ windows: [time('10:00', '13:00'), time('12:59', '16:00')] }, { 'windows.1.from': 'overlap' }],
  [{ windows: [time('10:00', '13:00', '-1')] }, { 'windows.0.maxOrders': 'most' }],
  [{ closedDays: ['', '2020-01-01'] }, { 'closedDays.0': 'day', 'closedDays.1': 'day' }],
  [{ extras: [{ ...EXTRA, priceFils: '1000.25' }] }, { 'extras.0.priceFils': 'price' }],
  [{ extras: [{ ...EXTRA, promptEn: 'What should it say?' }] }, { 'extras.0.promptAr': 'ask' }],
  [
    { nameEn: ' ', aboutTextAr: '' },
    { nameEn: 'needed', aboutTextAr: 'needed' },
  ],
  [
    { phone: '', whatsapp: '12' },
    { phone: 'phone', whatsapp: 'phone' },
  ],
  [{ email: 'shop@' }, { email: 'email' }],
  [{ email: 'my shop@example.com' }, { email: 'email' }],
  [{ trn: '12345' }, { trn: 'trn' }],
];
test.each(BAD)('says what to do: %j', (typed, wrong) => {
  expect(wrongIn(typed)).toEqual(wrong);
});

test('not more than fits, and nothing that is no setting', () => {
  const hours = Array.from({ length: 9 }, (_, i) => ({ ...time(`1${i}:00`, `1${i}:30`), id: `t${i}` }));
  expect(SettingsInput.safeParse({ windows: hours.slice(1) }).success).toBe(true);
  expect(SettingsInput.safeParse({ windows: hours }).success).toBe(false);
  expect(SettingsInput.safeParse({ branches: Array(21).fill(BRANCH) }).success).toBe(false);
  expect(SettingsInput.safeParse({ vatRateBps: 0 }).success).toBe(false);
});

test('today can be closed until it is over in Dubai', () => {
  vi.useFakeTimers({ now: new Date('2026-12-31T19:59:00Z') });
  expect(wrongIn({ closedDays: ['2026-12-31'] })).toEqual({});
  vi.setSystemTime(new Date('2026-12-31T20:00:00Z'));
  expect(wrongIn({ closedDays: ['2026-12-31'] })).toEqual({ 'closedDays.0': 'day' });
});

test('what the shop has fills the fields, and can be sent back as it is', () => {
  const settings = {
    id: 1,
    nameEn: 'LAYL',
    nameAr: 'ليل',
    email: 'shop@example.com',
    phone: '+97141234567',
    whatsapp: null,
    trn: null,
    licence: null,
    aboutTextEn: 'We make chocolate.',
    aboutTextAr: 'نصنع الشوكولاتة.',
    teamLocale: 'en' as const,
    vatRateBps: 500,
    acceptingOrders: true,
    emirates: ['DUBAI' as const],
    deliveryFeeFils: 3025,
    freeDeliveryFromItems: 4,
    deliveryHoursAhead: 24,
    pickupHoursAhead: 24,
    closedDays: [new Date('2026-12-28T00:00:00Z'), new Date('2099-01-01T00:00:00Z')],
  };
  const rows = {
    branches: [{ ...BRANCH, position: 0 }],
    windows: [{ id: 't19', startMinute: 1140, endMinute: 1440, maxOrders: null }],
    extras: [{ ...EXTRA, priceFils: 1000, promptEn: null, promptAr: null, position: 0 }],
  };
  const fields = fieldsOf(settings, rows, new Date('2026-12-29T08:00:00Z'));
  expect(fields).toMatchObject({
    deliveryFeeFils: '30.25',
    phone: '+971 4 123 4567',
    whatsapp: '',
    windows: [time('19:00', '00:00')],
    closedDays: ['2099-01-01'],
    extras: [EXTRA],
  });
  const { id: _, vatRateBps: __, closedDays: ___, ...same } = settings;
  expect(SettingsInput.parse(fields)).toEqual({
    ...same,
    ...rows,
    branches: [BRANCH],
    extras: [{ ...EXTRA, priceFils: 1000, promptEn: null, promptAr: null }],
    closedDays: ['2099-01-01'],
  });
});
