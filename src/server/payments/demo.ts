import 'server-only';
import { randomUUID } from 'node:crypto';
import type { PaymentProvider } from './provider';

/** No money moves here. Its page is one of ours and tells its result to an action, not to the webhook. */
export const demo: PaymentProvider = {
  start: async ({ token, locale }) => ({ redirectUrl: `/${locale}/checkout/pay/${token}`, ref: randomUUID() }),
  readWebhook: async () => null,
  close: async () => 'CLOSED',
  refund: async () => {},
};
