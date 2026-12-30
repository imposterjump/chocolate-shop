import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Codes } from '@/components/shop/account/codes';
import { Details } from '@/components/shop/account/details';
import { Leave } from '@/components/shop/account/leave';
import { OnTheWay } from '@/components/shop/account/on-the-way';
import { Again } from '@/components/shop/again';
import { Refresh } from '@/components/shop/refresh';
import { Empty } from '@/components/ui/empty';
import { LinkButton } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { clientTexts } from '@/i18n/client-texts';
import { Link } from '@/i18n/navigation';
import { sayItems } from '@/lib/contents';
import { dubaiDay, showDay } from '@/lib/dates';
import { getAccount, STEP } from '@/server/queries/account';
import { getPhotosOf } from '@/server/queries/orders';
import { requireCustomer } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account');
  return { title: t('title'), robots: { index: false } };
}

const SHOW_MAX = 500;

/** Orders, codes and details of whoever is signed in, on one page (FR-ACC-01 to 05). */
export default async function Account({ searchParams }: PageProps<'/[locale]/account'>) {
  const user = await requireCustomer();
  const asked = Number((await searchParams).show);
  const show = Number.isInteger(asked) && asked > STEP ? Math.min(asked, SHOW_MAX) : STEP;
  const now = new Date();
  const [t, locale, account] = await Promise.all([getTranslations(), getLocale(), getAccount(user.id, show, now)]);
  const { customer, running, earlier, hasMore, codes } = account;
  const photos = await getPhotosOf({ items: running.flatMap(({ items }) => items) });
  const texts = await clientTexts('common', 'errors', 'home', 'item', 'cart', 'checkout', 'account');
  return (
    <NextIntlClientProvider messages={texts}>
      <div className="page account">
        {running.length > 0 && <Refresh />}
        <h1 className="display">{t('account.title')}</h1>
        {running.map((order) => (
          <OnTheWay key={order.id} order={order} photos={photos} />
        ))}
        {running.length + earlier.length === 0 && (
          <Empty title={t('account.empty')} text={t('account.emptyText')}>
            <LinkButton href="/shop">{t('common.do.seeAll')}</LinkButton>
          </Empty>
        )}
        {earlier.length > 0 && (
          <section>
            <h2 className="display">{t('account.earlier')}</h2>
            <ul className="past">
              {earlier.map(({ id, token, placedAt, status, totalFils, items }) => (
                <li key={id}>
                  <small className="text-muted text-sm">
                    {showDay(dubaiDay(placedAt), locale, now)}
                    {status === 'CANCELLED' && ` · ${t('account.cancelled')}`}
                  </small>
                  <Link href={`/orders/${token}`} className="wrap-anywhere">
                    {sayItems(items, locale)}
                  </Link>
                  <Price fils={totalFils} />
                  <Again token={token} />
                </li>
              ))}
            </ul>
            {hasMore && (
              <p className="mt-5">
                <Link href={`/account?show=${show + STEP}`} scroll={false} className="text-link">
                  {t('account.more')}
                </Link>
              </p>
            )}
          </section>
        )}
        {codes.length > 0 && (
          <section>
            <h2 className="display">{t('account.codes.title')}</h2>
            <Codes codes={codes} now={now} />
          </section>
        )}
        <section id="me" className="scroll-mt-(--head)">
          <h2 className="display">{t('account.details.title')}</h2>
          <Details
            name={customer?.name ?? user.name}
            phone={customer?.phone ?? null}
            email={user.email}
            locale={customer?.locale ?? locale}
          >
            <Leave isRunning={running.length > 0} />
          </Details>
        </section>
      </div>
    </NextIntlClientProvider>
  );
}
