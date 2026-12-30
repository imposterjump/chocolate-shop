import 'server-only';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';
import { Token } from '@/lib/order-schema';

/** The cookie with the orders of this device. Whoever has the secret of an order can open it, so no script may read this. */
export const DEVICE_ORDERS = 'orders';
const MOST = 10;

/** Their secrets, the newest first. A cookie can hold anything, so only what looks like one counts. */
export async function deviceOrders() {
  const kept = (await cookies()).get(DEVICE_ORDERS)?.value.split('.') ?? [];
  return kept.filter((token) => Token.safeParse({ token }).success).slice(0, MOST);
}

/** For an order that was placed here, or found with its number and email. One that is only opened may be somebody else's. */
export async function rememberOrder(token: string) {
  const others = (await deviceOrders()).filter((one) => one !== token);
  (await cookies()).set(DEVICE_ORDERS, [token, ...others].slice(0, MOST).join('.'), {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.APP_URL.startsWith('https'),
    maxAge: 90 * 24 * 60 * 60,
  });
}
