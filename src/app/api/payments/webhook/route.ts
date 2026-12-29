import { env } from '@/lib/env';
// biome-ignore lint/style/noRestrictedImports: an address that changes something is wired like an action
import { db } from '@/server/db';
import { log, traceOf } from '@/server/log';
import { provider } from '@/server/payments/provider';
import { recordPayment } from '@/server/services/payments';

/** The gateway reports a payment. It reports again until it gets a 200, so an error of ours loses nothing. */
export async function POST(request: Request) {
  try {
    const report = await provider.readWebhook(request);
    if (!report) return new Response(null, { status: 404 }); // always, while the payments are a demonstration
    await recordPayment(db, { provider: env.PAYMENT_PROVIDER, ...report, now: new Date() });
    return new Response(null, { status: 200 });
  } catch (error) {
    log.error({ action: 'webhook', ...traceOf(error) }, 'action failed');
    return new Response(null, { status: 500 });
  }
}
