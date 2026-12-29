import type { DiscountCode } from '@/generated/prisma/client';
import type { Locale } from '@/i18n/routing';
import { dubaiDay, showDay } from './dates';
import { latinDigits } from './digits';
import { readCount, readPrice } from './item';
import { USES_MAX } from './limits';
import { showMoney } from './money';
import type { Translator } from './types';
import { listWords } from './words';

/** As it is stored. A code copied from a message in Arabic brings invisible direction marks along (\p{Cf}). */
export const cleanCode = (text: string) =>
  latinDigits(text)
    .replace(/[\s\p{Cf}]/gu, '')
    .toUpperCase();

/** What the shop accepts as a code. */
export const CODE = /^[A-Z0-9]{3,20}$/;
/** Whoever types only "27" gets the year 27. */
export const CODE_DAY_MIN = '2020-01-01';

type Facts = Pick<
  DiscountCode,
  'type' | 'value' | 'maxDiscountFils' | 'minSubtotalFils' | 'usageLimit' | 'perCustomerLimit' | 'assignedOnly'
>;

/** What a code does, in one line: "10% off, at most AED 60, once per client". */
export function sayCode(t: Translator, locale: Locale, code: Facts, more: string[] = []) {
  const { type, value, maxDiscountFils, minSubtotalFils, usageLimit, perCustomerLimit, assignedOnly } = code;
  const aed = (fils: number) => ({ price: t('common.price.aed', { amount: showMoney(fils) }) });
  const parts = [
    type === 'PERCENT' ? t('admin.codes.sayPercent', { value }) : t('admin.codes.sayFixed', aed(value)),
    maxDiscountFils && t('admin.codes.sayMax', aed(maxDiscountFils)),
    minSubtotalFils && t('admin.codes.sayMin', aed(minSubtotalFils)),
    t('admin.codes.sayPer', { count: perCustomerLimit }),
    usageLimit && t('admin.codes.sayLimit', { count: usageLimit }),
    assignedOnly && t('admin.codes.sayWho'),
    ...more,
  ];
  return listWords(
    parts.filter((part) => typeof part === 'string'),
    locale,
  );
}

type Days = { firstDay: string | null; lastDay: string | null };

/** "from 1 January", "until 31 March", "no end". */
export const sayDays = (t: Translator, locale: Locale, { firstDay, lastDay }: Days, now: Date) => [
  ...(firstDay ? [t('admin.codes.sayFrom', { date: showDay(firstDay, locale, now) })] : []),
  lastDay ? t('admin.codes.sayUntil', { date: showDay(lastDay, locale, now) }) : t('admin.codes.noEnd'),
];

const money = (fils: number | null | undefined) => (fils ? showMoney(fils) : '');

/** What stands in the fields of the form, the numbers as they are typed. A new code has the usual ones. */
export const fieldsOf = (code: DiscountCode | null) => ({
  code: code?.code ?? '',
  type: code?.type ?? 'PERCENT',
  value: code?.type === 'FIXED' ? money(code.value) : String(code?.value ?? ''),
  max: money(code?.maxDiscountFils),
  min: money(code?.minSubtotalFils),
  firstDay: code?.startsAt ? dubaiDay(code.startsAt) : '',
  lastDay: code?.endsAt ? dubaiDay(code.endsAt) : '',
  limit: String(code?.usageLimit ?? ''),
  per: String(code?.perCustomerLimit ?? 1),
  assignedOnly: code?.assignedOnly ?? false,
  isActive: code?.isActive ?? true,
});
export type CodeFields = ReturnType<typeof fieldsOf>;

/** The names of the texts in admin.codes that say what to do */
type Advice = 'codeBad' | 'percentBad' | 'amountBad' | 'countBad' | 'yearBad' | 'endBad' | 'pastBad';
type WrongCode = Partial<Record<keyof CodeFields, Advice>>;

/** What is sent, and which fields are wrong. The server checks all of it again. */
export function readCode({ code, value, max, min, firstDay, lastDay, limit, per, ...others }: CodeFields) {
  const wrong: WrongCode = {};
  const take = (field: keyof CodeFields, number: number | null, advice: Advice) => {
    if (number === null) wrong[field] = advice;
    return number ?? 0;
  };
  const amount = (typed: string) => readPrice(typed) || null; // 0 off, or at most 0, is no code
  const isPercent = others.type === 'PERCENT';
  const input = {
    ...others,
    code: cleanCode(code),
    value: isPercent
      ? take('value', readCount(value, 1, 100), 'percentBad')
      : take('value', amount(value), 'amountBad'),
    maxDiscountFils: isPercent && max.trim() ? take('max', amount(max), 'amountBad') : null,
    minSubtotalFils: min.trim() ? take('min', readPrice(min), 'amountBad') : 0,
    firstDay: firstDay || null,
    lastDay: lastDay || null,
    usageLimit: limit.trim() ? take('limit', readCount(limit, 1, USES_MAX), 'countBad') : null,
    perCustomerLimit: take('per', readCount(per, 1, USES_MAX), 'countBad'),
  };
  if (!CODE.test(input.code)) wrong.code = 'codeBad';
  if (firstDay && lastDay && lastDay < firstDay) wrong.lastDay = 'endBad';
  if (firstDay && firstDay < CODE_DAY_MIN) wrong.firstDay = 'yearBad';
  if (lastDay && lastDay < CODE_DAY_MIN) wrong.lastDay = 'yearBad';
  return { input, wrong };
}
