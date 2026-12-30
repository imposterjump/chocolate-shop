import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Empty } from '@/components/ui/empty';
import { LinkButton } from '@/components/ui/link-button';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('order');
  return { title: t('unknownTitle') };
}

export default function UnknownOrder() {
  const t = useTranslations();
  return (
    <div className="page">
      <Empty isPage title={t('order.unknownTitle')} text={t('order.unknownText')}>
        <LinkButton href="/orders">{t('common.nav.orders')}</LinkButton>
      </Empty>
    </div>
  );
}
