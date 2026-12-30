import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Empty } from '@/components/ui/empty';
import { LinkButton, TextLink } from '@/components/ui/link-button';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('common.notFound');
  return { title: t('title') };
}

export default function NotFound() {
  const t = useTranslations('common');
  return (
    <div className="page">
      <Empty isPage title={t('notFound.title')} text={t('notFound.text')}>
        <LinkButton href="/shop">{t('do.seeAll')}</LinkButton>
        <TextLink href="/orders">{t('nav.orders')}</TextLink>
      </Empty>
    </div>
  );
}
