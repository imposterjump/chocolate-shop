import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Attention } from '@/components/admin/dashboard/attention';
import { Figures } from '@/components/admin/dashboard/figures';
import { MostOrdered } from '@/components/admin/dashboard/most-ordered';
import { Sales } from '@/components/admin/dashboard/sales';
import { Refresh } from '@/components/shop/refresh';
import { TextLink } from '@/components/ui/link-button';
import { Link, redirect } from '@/i18n/navigation';
import { daysOf, weeksOf } from '@/lib/chart';
import { showCount } from '@/lib/digits';
import { PERIODS } from '@/lib/limits';
import { countOrders } from '@/server/queries/order-desk';
import { getAttention, getFigures, getMostOrdered } from '@/server/queries/reports';
import { getSettings } from '@/server/queries/settings';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.nav'))('dashboard') };
}

/** In which order the line at the end counts them, and how it calls them: deliveries and pickups together. */
const STATUSES = {
  AWAITING_PAYMENT: 'status.AWAITING_PAYMENT',
  NEW: 'status.NEW',
  PREPARING: 'status.PREPARING',
  OUT_FOR_DELIVERY: 'orders.out',
  DELIVERED: 'orders.done',
  CANCELLED: 'status.CANCELLED',
} as const;

/** How things are, to be read in ten seconds (PAGES 4.2). For the staff the orders are the beginning. */
export default async function DashboardPage({ searchParams }: PageProps<'/[locale]/admin'>) {
  const { role } = await requireRole('staff');
  const [t, locale, { days }] = await Promise.all([getTranslations('admin'), getLocale(), searchParams]);
  if (role !== 'owner') redirect({ href: '/admin/orders', locale });

  const now = new Date();
  const period = PERIODS.find((one) => String(one) === days) ?? PERIODS[0];
  const [figures, attention, items, counts, { acceptingOrders }, common] = await Promise.all([
    getFigures(period, now),
    getAttention(now),
    getMostOrdered(period, now),
    countOrders(),
    getSettings(),
    getTranslations('common'),
  ]);
  const statuses = (Object.keys(STATUSES) as (keyof typeof STATUSES)[]).filter((one) => figures.inStatus(one) > 0);
  return (
    <div className="sheet">
      <Refresh />
      <div className="sheet-head">
        <h1>{t('nav.dashboard')}</h1>
        {!acceptingOrders && (
          <p className="text-warn basis-full font-medium">
            {t('dash.paused')} <TextLink href="/admin/settings">{t('nav.settings')}</TextLink>
          </p>
        )}
        <nav aria-label={t('dash.period')} className="tabs basis-full">
          {PERIODS.map((one) => (
            <Link key={one} href={`/admin?days=${one}`} aria-current={one === period ? 'page' : undefined}>
              {t('dash.last', { days: one })}
            </Link>
          ))}
        </nav>
      </div>
      <Figures figures={figures} />
      <Attention attention={attention} />
      <Sales
        days={daysOf(figures.days, common('when.todayTitle'), locale)}
        weeks={period > 30 ? weeksOf(figures.days, locale) : undefined}
        isNew={counts.length === 0}
      />
      <MostOrdered items={items} />
      {statuses.length > 0 && (
        <section>
          <h2>{t('dash.byStatus', { days: period })}</h2>
          <ul className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1">
            {statuses.map((status) => (
              <li key={status}>
                {t(STATUSES[status])} <b className="font-medium">{showCount(figures.inStatus(status))}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
