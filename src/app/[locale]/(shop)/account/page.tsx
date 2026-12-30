import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Codes } from '@/components/shop/account/codes';
import { Details } from '@/components/shop/account/details';
import { Leave } from '@/components/shop/account/leave';
import { Elsewhere } from '@/components/shop/order/elsewhere';
import { Orders } from '@/components/shop/order/orders';
import { Empty } from '@/components/ui/empty';
import { LinkButton } from '@/components/ui/link-button';
import { clientTexts } from '@/i18n/client-texts';
import { Link } from '@/i18n/navigation';
import { getAccount } from '@/server/queries/account';
import { getMyOrders, knownHere, STEP } from '@/server/queries/orders';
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
  const known = await knownHere();
  const [t, locale, { running, earlier, hasMore }, { customer, codes }] = await Promise.all([
    getTranslations(),
    getLocale(),
    getMyOrders(known, show),
    getAccount(user.id, now),
  ]);
  const texts = await clientTexts('common', 'errors', 'item', 'cart', 'checkout', 'order', 'account');
  return (
    <NextIntlClientProvider messages={texts}>
      <div className="page account">
        <h1 className="display">{t('account.title')}</h1>
        {running.length + earlier.length === 0 && (
          <Empty title={t('account.empty')} text={t('account.emptyText')}>
            <LinkButton href="/shop">{t('common.do.seeAll')}</LinkButton>
          </Empty>
        )}
        <Orders running={running} earlier={earlier}>
          {hasMore && (
            <p className="mt-5">
              <Link href={`/account?show=${show + STEP}`} scroll={false} className="text-link">
                {t('account.more')}
              </Link>
            </p>
          )}
        </Orders>
        <Elsewhere />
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
