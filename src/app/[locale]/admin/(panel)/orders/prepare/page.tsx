import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { z } from 'zod';
import { PrintButton } from '@/components/shop/order/print';
import { TextLink } from '@/components/ui/link-button';
import { Link } from '@/i18n/navigation';
import { dubaiDay, showDay, showShortDay, showWeekday } from '@/lib/dates';
import { nameIn } from '@/lib/item';
import { getDaysToMake, getToMake } from '@/server/queries/order-desk';
import { listWork, type Work } from '@/server/rules/prepare';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.orders'))('list') };
}

/** What the kitchen has to make on a day, for a screen and for paper (FR-AOR-10). */
export default async function PreparePage({ searchParams }: PageProps<'/[locale]/admin/orders/prepare'>) {
  await requireRole('staff');
  const [t, locale, { day }, open] = await Promise.all([
    getTranslations('admin'),
    getLocale(),
    searchParams,
    getDaysToMake(),
  ]);
  const now = new Date();
  const typed = z.iso.date().safeParse(day);
  const today = dubaiDay(now);
  const chosen = typed.success ? typed.data : (open.find((day) => day >= today) ?? today);
  const { boxes, extras, plaques, cards } = listWork(await getToMake(chosen));
  const names = ({ nameEn, nameAr }: Work['boxes'][number]) => nameIn(locale, { nameEn, nameAr }, '');
  const row = (key: string, count: number, text: ReactNode, note?: ReactNode) => (
    <tr key={key}>
      <td>{`${count} ×`}</td>
      <td>
        {text}
        {note && <small className="block text-sm">{note}</small>}
      </td>
    </tr>
  );
  const words = (text: string) => (
    <span dir="auto" className="large block whitespace-pre-wrap">
      {text}
    </span>
  );
  const numbered = (name: string, number: number) => (
    <>
      {`${name}, `}
      <bdi dir="ltr">{number}</bdi>
    </>
  );
  return (
    <div className="sheet work">
      <div className="sheet-head">
        <h1>{t('orders.prepare', { day: `${showWeekday(chosen, locale)}, ${showDay(chosen, locale, now)}` })}</h1>
        <span className="print:hidden">
          <TextLink href="/admin/orders">{t('orders.back')}</TextLink>
        </span>
        <PrintButton>{t('one.print')}</PrintButton>
      </div>
      {open.length > 0 && (
        <nav aria-label={t('orders.list')} className="tabs print:hidden">
          {open.map((day) => (
            <Link
              key={day}
              href={`/admin/orders/prepare?day=${day}`}
              aria-current={day === chosen ? 'page' : undefined}
            >
              {`${showWeekday(day, locale)}, ${showShortDay(day, locale)}`}
            </Link>
          ))}
        </nav>
      )}
      {boxes.length === 0 ? (
        <p>{t('orders.nothing')}</p>
      ) : (
        <>
          <Part title={t('orders.make')}>
            {boxes.map((box) => row(box.nameEn, box.count, <b>{names(box)}</b>))}
            {extras.map((extra) => row(`+ ${extra.nameEn}`, extra.count, names(extra)))}
          </Part>
          {plaques.length > 0 && (
            <Part title={t('one.plaque')}>
              {plaques.map(({ text, count, box, number }, n) =>
                row(`${number} ${n}`, count, words(text), numbered(nameIn(locale, box, ''), number)),
              )}
            </Part>
          )}
          {cards.length > 0 && (
            <Part title={t('one.card')}>
              {cards.map(({ text, count, name, number }, n) =>
                row(`${number} ${n}`, count, words(text), numbered(nameIn(locale, name, ''), number)),
              )}
            </Part>
          )}
        </>
      )}
    </div>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2>{title}</h2>
    <table>
      <tbody>{children}</tbody>
    </table>
  </section>
);
