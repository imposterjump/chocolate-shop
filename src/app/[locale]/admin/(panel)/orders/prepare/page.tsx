import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { z } from 'zod';
import { TabRow } from '@/components/admin/tab-row';
import { PrintButton } from '@/components/shop/order/print';
import { Back } from '@/components/ui/back';
import { Link } from '@/i18n/navigation';
import { dubaiDay, showDay, showWeekday } from '@/lib/dates';
import { nameIn } from '@/lib/item';
import { dayTitle } from '@/lib/when';
import { listWords } from '@/lib/words';
import { getDaysToMake, getToMake } from '@/server/queries/order-desk';
import { listWork, type Work } from '@/server/rules/prepare';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.orders'))('list') };
}

/** What the kitchen has to make on a day, for a screen and for paper (FR-AOR-10). */
export default async function PreparePage({ searchParams }: PageProps<'/[locale]/admin/orders/prepare'>) {
  await requireRole('staff');
  const [t, all, locale, { day }, open] = await Promise.all([
    getTranslations('admin'),
    getTranslations(),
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
    <span className="large block whitespace-pre-wrap">
      <bdi>{text}</bdi>
    </span>
  );
  const numbered = (name: string, number: number) => (
    <>
      {listWords([name, ''], locale)}
      <bdi dir="ltr">{number}</bdi>
    </>
  );
  return (
    <div className="sheet work">
      <div className="sheet-head">
        <Back to="/admin/orders" className="me-1.5 print:hidden" />
        <h1>
          {t('orders.prepare', {
            day: listWords([showWeekday(chosen, locale), showDay(chosen, locale, now)], locale),
          })}
        </h1>
        <PrintButton>{t('one.print')}</PrintButton>
      </div>
      {open.length > 0 && (
        <TabRow label={t('orders.list')} at={open.indexOf(chosen)} className="print:hidden">
          {open.map((day) => (
            <Link
              key={day}
              href={`/admin/orders/prepare?day=${day}`}
              aria-current={day === chosen ? 'page' : undefined}
            >
              {dayTitle(all, locale, day, now)}
            </Link>
          ))}
        </TabRow>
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
