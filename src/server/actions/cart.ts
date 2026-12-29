'use server';

import { z } from 'zod';
import { ok } from '@/lib/result';
import { text } from '@/lib/text';
import { addressOfVisitor } from '../address';
import { db } from '../db';
import { currentCustomerId } from '../queries/account';
import { giveBack, mayTry } from '../services/limits';
import { CartLines, quoteCart } from '../services/quote';
import { shopAction } from './wire';

const Asked = z.object({ lines: CartLines, isPickup: z.boolean(), code: text(40).optional() });

/** What the cart costs now. The cart lives in the browser, so its prices are read through an action. */
export const getQuote = shopAction('getQuote', Asked, async ({ lines, code, isPickup }, { now }) => {
  if (!code) return ok(await quoteCart(db, lines, { isPickup, now }));
  const customerId = await currentCustomerId(); // whose code it may be
  const quote = (code?: string) => quoteCart(db, lines, { isPickup, code, now, customerId });
  // Nobody finds a code by trying: after too many that do not exist, a right one is not told from a wrong one either
  const address = await addressOfVisitor();
  const failure = { code: 'RATE_LIMITED' as const };
  if (!(await mayTry(db, 'codeAddress', address, now))) return ok({ ...(await quote()), code: { code, failure } });
  const answer = await quote(code);
  if (answer.code?.failure?.code !== 'CODE_UNKNOWN') await giveBack(db, 'codeAddress', address);
  return ok(answer);
});
