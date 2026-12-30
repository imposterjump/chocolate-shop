import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Attention } from '@/components/admin/dashboard/attention';
import { Figures } from '@/components/admin/dashboard/figures';
import { Sales } from '@/components/admin/dashboard/sales';
import { SoldAndLeft } from '@/components/admin/dashboard/sold-and-left';
import { Statuses } from '@/components/admin/dashboard/statuses';
import { TabRow } from '@/components/admin/tab-row';
import { Refresh } from '@/components/shop/refresh';
import { TextLink } from '@/components/ui/link-button';
import { Link, redirect } from '@/i18n/navigation';
import { PERIODS } from '@/lib/limits';
import { countOrders } from '@/server/queries/order-desk';
import { getAttention, getFigures, getSold } from '@/server/queries/reports';
import { getSettings } from '@/server/queries/settings';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.nav'))('dashboard') };
}

/** How things are, to be read in ten seconds (PAGES 4.2). For the staff the orders are the beginning. */
export default async function DashboardPage({ searchParams }: PageProps<'/[locale]/admin'>) {
  const { role } = await requireRole('staff');
  const [t, asked] = await Promise.all([getTranslations('admin'), searchParams]);
  if (role !== 'owner') redirect({ href: '/admin/orders', locale: await getLocale() });

  const now = new Date();
  const period = PERIODS.find((one) => one === asked.period) ?? '7';
  const [figures, attention, items, counts, { acceptingOrders }] = await Promise.all([
    getFigures(period, now),
    getAttention(now),
    getSold(period, now),
    countOrders(),
    getSettings(),
  ]);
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
        <TabRow label={t('dash.period')} at={PERIODS.indexOf(period)} className="basis-full">
          {PERIODS.map((one) => (
            <Link
              key={one}
              href={`/admin?period=${one}`}
              aria-current={one === period ? 'page' : undefined}
              className="last:justify-center" // a short word on a line as wide as a finger
            >
              {t(`dash.in.${one}`)}
            </Link>
          ))}
        </TabRow>
      </div>
      <div className="cards">
        <Figures figures={figures} period={period} />
        <Attention attention={attention} />
        <Statuses figures={figures} period={period} />
        <Sales figures={figures} period={period} isNew={counts.length === 0} />
        <SoldAndLeft items={items} period={period} />
      </div>
    </div>
  );
}
