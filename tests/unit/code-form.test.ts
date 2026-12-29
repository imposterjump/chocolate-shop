import { createTranslator } from 'next-intl';
import { expect, test } from 'vitest';
import { type CodeFields, fieldsOf, readCode, sayCode, sayDays } from '@/lib/code';
import adminAr from '../../messages/ar/admin.json';
import commonAr from '../../messages/ar/common.json';
import admin from '../../messages/en/admin.json';
import common from '../../messages/en/common.json';

const en = createTranslator({ locale: 'en', messages: { admin, common } });
const ar = createTranslator({ locale: 'ar', messages: { admin: adminAr, common: commonAr } });
const NOW = new Date('2026-12-29T08:00:00Z');

const PLAIN = {
  type: 'PERCENT' as const,
  value: 10,
  maxDiscountFils: null,
  minSubtotalFils: 0,
  usageLimit: null,
  perCustomerLimit: 1,
  assignedOnly: false,
};
const EVERYTHING = {
  ...PLAIN,
  maxDiscountFils: 6000,
  minSubtotalFils: 15_050,
  usageLimit: 100,
  perCustomerLimit: 2,
  assignedOnly: true,
};

test('what a code does, in one line', () => {
  expect(sayCode(en, 'en', PLAIN)).toBe('10% off, once per client');
  expect(sayCode(en, 'en', { ...PLAIN, type: 'FIXED', value: 2525 })).toBe('AED 25.25 off, once per client');
  expect(sayCode(en, 'en', EVERYTHING)).toBe(
    '10% off, at most AED 60, orders from AED 150.50, 2 times per client, 100 uses in total, chosen clients only',
  );
  expect(sayCode(ar, 'ar', PLAIN)).toBe('خصم 10%، مرة لكل عميل');
  expect(sayCode(ar, 'ar', EVERYTHING)).toBe(
    'خصم 10%، بحد أقصى 60 درهم، للطلبات من 150.50 درهم، مرتين لكل عميل، 100 مرة إجمالًا، لعملاء محددين فقط',
  );
});

test('and when', () => {
  const none = { firstDay: null, lastDay: null };
  expect(sayDays(en, 'en', none, NOW)).toEqual(['no end']);
  expect(sayDays(en, 'en', { firstDay: '2026-12-31', lastDay: '2027-01-31' }, NOW)).toEqual([
    'from 31 December',
    'until 31 January 2027',
  ]);
  expect(sayDays(ar, 'ar', { ...none, lastDay: '2027-01-31' }, NOW)).toEqual(['حتى 31 يناير 2027']);
});

const typed = (more: Partial<CodeFields>) => readCode({ ...fieldsOf(null), code: 'EID15', value: '15', ...more });

test('what is typed becomes what is stored', () => {
  expect(typed({ code: ' eid 15', value: '١٥', max: '60', min: '150.5', limit: '100', per: '2' })).toEqual({
    wrong: {},
    input: {
      type: 'PERCENT',
      code: 'EID15',
      value: 15,
      maxDiscountFils: 6000,
      minSubtotalFils: 15_050,
      firstDay: null,
      lastDay: null,
      usageLimit: 100,
      perCustomerLimit: 2,
      assignedOnly: false,
      isActive: true,
    },
  });
  // "At most" is asked only for a percentage. What stood there before does not come along unseen, nor is it wrong
  expect(typed({ type: 'FIXED', value: '25', max: 'a lot' })).toMatchObject({
    wrong: {},
    input: { value: 2500, maxDiscountFils: null },
  });
});

test.each<[string, Partial<CodeFields>, object]>([
  ['nothing at all', { code: '', value: '' }, { code: 'codeBad', value: 'percentBad' }],
  ['a code of two', { code: 'AB' }, { code: 'codeBad' }],
  ['a code of 21', { code: 'A'.repeat(21) }, { code: 'codeBad' }],
  ['other letters', { code: 'عيد15' }, { code: 'codeBad' }],
  ['0%', { value: '0' }, { value: 'percentBad' }],
  ['101%', { value: '101' }, { value: 'percentBad' }],
  ['half a percent', { value: '7.5' }, { value: 'percentBad' }],
  ['0 off', { type: 'FIXED', value: '0' }, { value: 'amountBad' }],
  ['no coin', { type: 'FIXED', value: '25.10' }, { value: 'amountBad' }],
  ['at most 0', { max: '0' }, { max: 'amountBad' }],
  ['no use', { limit: '0', per: '0' }, { limit: 'countBad', per: 'countBad' }],
  ['uses left empty', { per: '' }, { per: 'countBad' }],
  ['the end first', { firstDay: '2027-02-01', lastDay: '2027-01-31' }, { lastDay: 'endBad' }],
  ['the year 27', { firstDay: '0027-01-01', lastDay: '0027-01-31' }, { firstDay: 'yearBad', lastDay: 'yearBad' }],
  ['one day', { firstDay: '2027-01-31', lastDay: '2027-01-31' }, {}],
])('wrong or not: %s', (_, fields, wrong) => expect(typed(fields).wrong).toEqual(wrong));
