import 'server-only';
import { z } from 'zod';
import { DiscountType } from '@/generated/prisma/enums';
import { CODE, CODE_DAY_MIN, cleanCode } from '@/lib/code';
import { atDubai } from '@/lib/dates';
import { PRICE_MAX, USES_MAX } from '@/lib/limits';
import { isCoin } from '@/lib/money';
import { fail, ok } from '@/lib/result';
import type { Db } from '../db';
import { isThere } from './customers';
import { itemId, price } from './items';

const uses = z.int().min(1).max(USES_MAX);
const day = z.iso
  .date()
  .refine((day) => day >= CODE_DAY_MIN)
  .nullable();

/**
 * What the form of a code sends. The browser says earlier what is wrong, but only this decides. One thing only the browser
 * says: that the last day is over. Such a code is worth nothing, `checkCode` refuses it.
 */
export const CodeInput = z
  .object({
    id: itemId, // of a new one too: whoever sends it twice, because no answer came, has it once
    code: z.string().max(100).transform(cleanCode).pipe(z.string().regex(CODE)),
    type: z.enum(DiscountType),
    value: z.int().min(1),
    maxDiscountFils: price.min(1).nullable(),
    minSubtotalFils: price,
    firstDay: day,
    lastDay: day,
    usageLimit: uses.nullable(),
    perCustomerLimit: uses,
    assignedOnly: z.boolean(),
    isActive: z.boolean(),
  })
  .refine(({ type, value }) => (type === 'PERCENT' ? value <= 100 : value <= PRICE_MAX && isCoin(value)), {
    path: ['value'],
  })
  .refine(({ firstDay, lastDay }) => !firstDay || !lastDay || firstDay <= lastDay, { path: ['lastDay'] });

/** Puts a code into somebody's account. Given twice, they have it once. */
export async function giveCode(db: Db, { clientId, codeId }: { clientId: string; codeId: string }) {
  const [client, code] = await Promise.all([
    db.customer.count({ where: { id: clientId, ...isThere } }),
    db.discountCode.count({ where: { id: codeId, isActive: true } }),
  ]);
  if (client === 0 || code === 0) return fail({ code: 'NOT_FOUND' });
  const data = { customerId: clientId, discountCodeId: codeId };
  await db.customerCode.createMany({ data, skipDuplicates: true });
  return ok(undefined);
}

/**
 * New or changed. It says how everything shall be, so if two owners have the same code open, the last one wins. Orders
 * keep the discount they were given.
 */
export async function saveCode(db: Db, { id, firstDay, lastDay, ...input }: z.output<typeof CodeInput>) {
  const data = {
    ...input,
    maxDiscountFils: input.type === 'PERCENT' ? input.maxDiscountFils : null,
    startsAt: firstDay && atDubai(firstDay, 0),
    endsAt: lastDay && new Date(atDubai(lastDay, 24 * 60).getTime() - 1), // the last day counts to its end
  };
  const other = await db.discountCode.count({ where: { code: data.code, id: { not: id } } });
  if (other > 0) return fail({ code: 'VALIDATION', field: 'code' });
  await db.discountCode.upsert({ where: { id }, create: { id, ...data }, update: data });
  return ok(undefined);
}
