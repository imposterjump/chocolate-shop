import 'server-only';
import { after } from 'next/server';
import type { News } from './send';

/**
 * After the answer is out, so nobody waits for a mail server. The timer has no answer to wait for: there it begins at once.
 * What sends is only loaded now: it needs next-intl, which does not start in scripts, and the sample orders come by here.
 */
export function tellLater(orderId: string, news: News) {
  const tell = async () => (await import('./send')).tellAbout(orderId, news);
  try {
    after(tell);
  } catch {
    void tell();
  }
}
