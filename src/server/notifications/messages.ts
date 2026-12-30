import 'server-only';
import type { StoreSettings } from '@/generated/prisma/client';
import type { Locale } from '@/i18n/routing';
import { textsIn } from '@/i18n/texts';
import { contentsOf } from '@/lib/contents';
import { dubaiDay, dubaiMinute, showClock } from '@/lib/dates';
import { env } from '@/lib/env';
import { nameIn } from '@/lib/item';
import { mapLink } from '@/lib/map';
import { showMoney } from '@/lib/money';
import { showPhone } from '@/lib/phone';
import { goalTitle } from '@/lib/status';
import type { Translator } from '@/lib/types';
import { arrivalDay, whenText } from '@/lib/when';
import { firstName } from '@/lib/words';
import type { FullOrder } from '../queries/orders';
import type { Message } from '../rules/messages';
import { payWord } from '../rules/news';
import { html, type Line, write } from './layout';
import type { Mail } from './mail';

type Shop = Pick<StoreSettings, 'nameEn' | 'nameAr' | 'phone'>;
type Told = { shop: Shop; locale: Locale; now: Date };

const phone = (number: string) => html`<bdi dir="ltr">${showPhone(number)}</bdi>`;
const typed = (text: string) => html`<bdi>${text}</bdi>`;

type Titled = Pick<FullOrder, 'number' | 'branchId' | 'totalFils' | 'dueFrom' | 'dueUntil'>;
/** Also for the history of an order, which names each message by its subject. */
export function subjectOf(t: Translator, message: Message, order: Titled, locale: Locale, now: Date) {
  const { number, branchId, totalFils, dueFrom, dueUntil } = order;
  if (message !== 'team') return t(`email.${message}.subject`, { number });
  const when = whenText(t, locale, { from: dueFrom, until: dueUntil }, now);
  const key = branchId ? 'email.team.subjectPickup' : 'email.team.subject';
  return t(key, { number, when, total: moneyIn(t)(totalFils) });
}

/** The words of a message, the whole order, and one button. */
export async function orderMail(message: Message, order: FullOrder, { shop, locale, now }: Told): Promise<Mail> {
  const t = await textsIn(locale);
  const { number, token } = order;
  const isForTeam = message === 'team';
  const total = moneyIn(t)(order.totalFils);
  const when = whenText(t, locale, { from: order.dueFrom, until: order.dueUntil }, now);
  const path = isForTeam ? `admin/orders/${number}` : `orders/${token}`;
  return write({
    locale,
    shop: nameIn(locale, shop, ''),
    subject: subjectOf(t, message, order, locale, now),
    words: isForTeam
      ? [t('email.team.text')]
      : [
          t('email.greeting', { name: firstName(order.contactName) }),
          ...sentences(t, message, order, { locale, when, total }),
        ],
    rows: rowsOf(t, locale, order),
    facts: factsOf(t, locale, order, now, message),
    button: { text: t(`email.${message}.button`), href: `${env.APP_URL}/${locale}/${path}` },
    end: isForTeam ? undefined : html`${t('email.contact')} ${phone(shop.phone)}`,
  });
}

function sentences(
  t: Translator,
  message: Exclude<Message, 'team'>,
  order: FullOrder,
  { locale, when, total }: { locale: Locale; when: string; total: string },
): string[] {
  const { branch, recipientName } = order;
  const isOwed = order.paymentMethod === 'CASH' && order.paymentStatus !== 'PAID' && order.totalFils > 0;
  switch (message) {
    case 'received':
    case 'time':
      return [t(branch ? `email.${message}.textPickup` : `email.${message}.text`, { when })];
    case 'way':
      if (!isOwed) return [t('email.way.text')];
      return [
        t('email.way.text'),
        recipientName ? t('email.way.cashGift', { name: recipientName, total }) : t('email.way.cash', { total }),
      ];
    case 'ready':
      return [
        t('email.ready.text', { branch: nameIn(locale, branch, '') }),
        ...(isOwed ? [t('email.ready.cash', { total })] : []),
      ];
    case 'cancelled': {
      const hasPaid = order.payments.some(({ status }) => status === 'PAID');
      return [...(hasPaid ? [t('email.cancelled.paid')] : []), t('email.cancelled.text')];
    }
    default:
      return [t(`email.${message}.text`)];
  }
}

/** Mail apps cannot show the new sign. The mark before a minus keeps it at the front in Arabic too. */
const moneyIn = (t: Translator) => (fils: number) =>
  fils === 0 ? t('common.price.free') : t('email.aed', { amount: showMoney(fils).replace('−', '\u200e−') });

function rowsOf(t: Translator, locale: Locale, order: FullOrder) {
  const money = moneyIn(t);
  const { discountFils, discountCode, totalFils } = order;
  const pays = order.status === 'CANCELLED' ? null : payWord(order); // as on its page
  const items = order.items.map((item) => {
    const { quantity, name, inscription, extras } = contentsOf(item, locale);
    const details: Line[] = [
      ...extras.map((extra) => extra.name),
      ...(inscription ? [t('checkout.onPlaque', { text: inscription })] : []),
      ...extras.flatMap(({ text }) => (text ? [t('checkout.onCard', { text })] : [])),
    ];
    return { name: `${quantity} × ${name}`, amount: money(item.lineTotalFils), details };
  });
  return [
    ...items,
    ...(discountFils > 0
      ? [{ name: html`${t('checkout.sum.discount')} ${typed(discountCode ?? '')}`, amount: money(-discountFils) }]
      : []),
    {
      name: t(order.branch ? 'checkout.way.pickup' : 'checkout.sum.delivery'),
      amount: money(order.deliveryFeeFils),
    },
    {
      name: t('checkout.sum.total'),
      amount: money(totalFils),
      details: pays ? [t(`order.pay.${pays}`)] : [],
      isTotal: true,
    },
  ];
}

/**
 * When and where, the day by its date: "tomorrow" is wrong as soon as somebody reads it the day after. What has arrived
 * has no time any more, and what is cancelled goes nowhere.
 */
function factsOf(t: Translator, locale: Locale, order: FullOrder, now: Date, message: Message) {
  if (message === 'cancelled') return [];
  const isDone = message === 'delivered' || message === 'pickedUp';
  const { branch, emirate, recipientName, contactName, dueFrom, dueUntil } = order;
  const time = t('common.when.between', {
    day: arrivalDay(locale, dubaiDay(dueFrom), now),
    from: showClock(dubaiMinute(dueFrom), locale),
    to: showClock(dubaiMinute(dueUntil), locale),
  });
  const address = branch && (locale === 'ar' ? branch.addressAr : branch.addressEn);
  const place: Line[] = address
    ? [
        nameIn(locale, branch, ''),
        address,
        html`<a href="${mapLink(address)}" style="color:inherit">${t('common.do.map')}</a>`,
      ]
    : [
        typed(recipientName ?? contactName),
        typed([order.addressLine, order.area].filter(Boolean).join(', ')),
        emirate ? t(`common.emirate.${emirate}`) : '',
        phone(order.recipientPhone ?? order.contactPhone),
      ];
  return [
    ...(isDone ? [] : [{ title: t('order.number', { number: order.number }), lines: [time] }]),
    { title: t(goalTitle(order.branchId !== null, isDone)), lines: place },
  ];
}

/** For the team: the link to choose a password, the first one or a new one. */
export async function passwordMail(
  message: 'invite' | 'password',
  { name, link }: { name: string; link: string },
  { shop, locale }: Omit<Told, 'now'>,
): Promise<Mail> {
  const t = await textsIn(locale);
  const wordmark = nameIn(locale, shop, '');
  return write({
    locale,
    shop: wordmark,
    subject: t(`email.${message}.subject`, { shop: wordmark }),
    words: [
      t('email.greeting', { name }),
      t(`email.${message}.text`),
      ...(message === 'invite'
        ? [html`<a href="${env.APP_URL}/${locale}/admin" style="color:inherit">${t('email.invite.later')}</a>`]
        : []),
    ],
    button: { text: t(`email.${message}.button`), href: link },
  });
}
