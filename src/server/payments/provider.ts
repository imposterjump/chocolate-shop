import 'server-only';
import type { Order } from '@/generated/prisma/client';
import { env } from '@/lib/env';
import { demo } from './demo';

/** What a payment gateway has to be able to do. Another one is one more file like `demo.ts` (P7-04). */
export interface PaymentProvider {
  /** Opens a page where this order can be paid. `ref` is the name of this attempt at the gateway. */
  start(order: Order): Promise<{ redirectUrl: string; ref: string }>;
  /** Reads what the gateway reports and checks its signature. Null: this is not from the gateway. */
  readWebhook(request: Request): Promise<{ ref: string; amountFils: number; result: 'PAID' | 'FAILED' } | null>;
  /** From now on nobody can pay on this page. PAID: somebody just did, the full amount. */
  close(ref: string): Promise<'CLOSED' | 'PAID'>;
  refund(ref: string, amountFils: number): Promise<void>;
}

export const provider: PaymentProvider = { demo }[env.PAYMENT_PROVIDER];

/** Its card page works everywhere but in the real shop: there an order would be paid without any money. */
export const isDemo = env.PAYMENT_PROVIDER === 'demo' && env.APP_ENV !== 'production';

/** Nobody can pay with a real card on the demonstration page, so the real shop does not offer it. */
export const takesCards = isDemo || env.PAYMENT_PROVIDER !== 'demo';
