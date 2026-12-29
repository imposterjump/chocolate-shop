import 'server-only';
import { z } from 'zod';

/**
 * The services of the browsers: Chrome, Edge, Firefox and Safari. The shop calls the address that a browser has sent it, so
 * only these: whoever makes one up could otherwise reach into our own network.
 */
const SERVICE =
  /^https:\/\/(fcm\.googleapis\.com|jmt17\.google\.com|([\w-]+\.)+(notify\.windows\.com|push\.services\.mozilla\.com|push\.apple\.com))\/[!-~]*$/;

/** One browser on one device, as it is known to its push service. */
export const Device = z.strictObject({
  endpoint: z.url().max(1000).regex(SERVICE),
  p256dh: z.string().regex(/^[\w-]{87}$/), // 65 bytes
  auth: z.string().regex(/^[\w-]{22}$/), // 16 bytes
});
export type Device = z.infer<typeof Device>;
