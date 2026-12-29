import 'server-only';
import { createTranslator } from 'next-intl';
import webpush, { WebPushError } from 'web-push';
import type { PushSubscription } from '@/generated/prisma/client';
import type { Locale } from '@/i18n/routing';
import { loadTexts } from '@/i18n/texts';
import { env } from '@/lib/env';
import type { Translator } from '@/lib/types';
import { whenText } from '@/lib/when';
import { db } from '../db';
import { log, traceOf } from '../log';
import type { FullOrder } from '../queries/orders';
import type { ForCustomer } from '../rules/messages';
import { subjectOf } from './messages';

const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = env;
const vapidDetails = publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
/** What a browser needs to know before it may be told something. Without it nobody is asked. */
export const pushKey = vapidDetails?.publicKey;

type Order = Pick<FullOrder, 'id' | 'number' | 'token' | 'branchId' | 'totalFils' | 'dueFrom' | 'dueUntil'>;
type Words = { title: string; body?: string; path: string };

/** To the devices that follow this order. It may be read on a locked screen, so no name, no address and no amount. */
export const tellCustomer = async (order: Order, message: Exclude<ForCustomer, 'received'>, now: Date) =>
  push(await db.pushSubscription.findMany({ where: { orderId: order.id } }), order.number, (t, locale) => ({
    title: subjectOf(t, message, order, locale, now),
    body:
      message === 'time'
        ? t(order.branchId ? 'email.time.textPickup' : 'email.time.text', { when: whenIn(t, locale, order, now) })
        : undefined,
    path: `orders/${order.token}`,
  }));

/** To every device of the team that wants it. Whoever is switched off has none. */
export const tellTeam = async (order: Order, news: 'new' | 'cancelled', now: Date) =>
  push(
    await db.pushSubscription.findMany({
      where: { orderId: null, user: { banned: false, role: { in: ['staff', 'owner'] } } },
    }),
    order.number,
    (t, locale) => ({
      title: t(`admin.push.${news}`, { number: order.number }),
      body: t('admin.push.due', { when: whenIn(t, locale, order, now) }),
      path: `admin/orders/${order.number}`,
    }),
  );

const whenIn = (t: Translator, locale: Locale, { dueFrom, dueUntil }: Order, now: Date) =>
  whenText(t, locale, { from: dueFrom, until: dueUntil }, now);

/** Never throws. A device that its service does not know any more is forgotten, the rest is for the log. */
async function push(devices: PushSubscription[], number: number, words: (t: Translator, locale: Locale) => Words) {
  if (!vapidDetails) return;
  const options = { vapidDetails, timeout: 10_000, TTL: 24 * 60 * 60, urgency: 'high' } as const;
  await Promise.all(
    devices.map(async ({ id, locale, endpoint, p256dh, auth }) => {
      try {
        const t = createTranslator({ locale, messages: await loadTexts(locale) });
        const { path, ...rest } = words(t, locale);
        const dir = locale === 'ar' ? 'rtl' : 'ltr';
        const note = { ...rest, url: `/${locale}/${path}`, tag: `order ${number}`, lang: locale, dir };
        await webpush.sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(note), options);
      } catch (error) {
        const isGone = error instanceof WebPushError && [404, 410].includes(error.statusCode);
        if (isGone) await db.pushSubscription.deleteMany({ where: { id } }).catch(() => {});
        else log.error({ device: id, ...traceOf(error) }, 'a device was not told');
      }
    }),
  );
}
