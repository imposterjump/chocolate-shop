import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Fold } from '@/components/ui/fold';
import { TextLink } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { nameIn } from '@/lib/item';
import type { getAttention } from '@/server/queries/reports';

type Props = { attention: Awaited<ReturnType<typeof getAttention>> };

/** Lines that stand open. A mail server that is down for a day would push everything else off the page */
const OPEN = 8;

/** What somebody should look after. Each line leads to the place for it, and without any there is nothing (FR-ADB-02). */
export async function Attention({ attention: { late, stock, mails, refunds } }: Props) {
  const [t, locale] = await Promise.all([getTranslations('admin'), getLocale()]);
  const allLate = {
    key: 'late',
    text: t('dash.lateOrders', { count: late.length }),
    path: '/admin/orders?date=late',
    action: t('dash.showThem'),
  };
  const oneLate = late.map((number) => ({
    key: 'late',
    text: t('dash.late', { number }),
    path: `/admin/orders/${number}`,
    action: t('dash.openOrder'),
  }));
  const lines: { key: string; text: ReactNode; count?: string; path: string; action: string }[] = [
    ...(late.length > 1 ? [allLate] : oneLate),
    ...stock.map(({ id, stock, ...item }) => ({
      key: id,
      text: nameIn(locale, item, ''),
      count: stock > 0 ? t('dash.left', { count: stock }) : t('soldOut'),
      path: '/admin/stock',
      action: t('dash.addStock'),
    })),
    ...refunds.map(({ id, number, amountFils }) => ({
      key: id,
      text: t.rich('dash.refund', { price: () => <Price fils={amountFils} />, number }),
      path: `/admin/orders/${number}`,
      action: t('dash.openOrder'),
    })),
    ...mails.map((number) => ({
      key: `mail-${number}`,
      text: t('dash.mailFailed', { number }),
      path: `/admin/orders/${number}#history`, // there it can be sent again
      action: t('dash.openOrder'),
    })),
  ];
  if (lines.length === 0) return null;
  const list = (some: typeof lines) => (
    <ul className="attention">
      {some.map(({ key, text, count, path, action }) => (
        <li key={key}>
          <span>{text}</span>
          {count && <span className="text-warn font-medium">{count}</span>}
          <TextLink href={path}>{action}</TextLink>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="to-do">
      <h2 className="mb-2.5">{t('dash.attention')}</h2>
      {list(lines.slice(0, OPEN))}
      {lines.length > OPEN && (
        <Fold title={t('dash.others', { count: lines.length - OPEN })}>{list(lines.slice(OPEN))}</Fold>
      )}
    </section>
  );
}
