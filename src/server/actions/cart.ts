'use server';

import { z } from 'zod';
import { ok } from '@/lib/result';
import { text } from '@/lib/text';
import { db } from '../db';
import { CartLines, quoteCart } from '../services/quote';
import { shopAction } from './wire';

const Asked = z.object({ lines: CartLines, isPickup: z.boolean(), code: text(40).optional() });

/** What the cart costs now. It changes nothing: the cart lives in the browser, so its prices are read through an action. */
export const getQuote = shopAction('getQuote', Asked, async ({ lines, ...context }, { now }) =>
  ok(await quoteCart(db, lines, { ...context, now })),
);
