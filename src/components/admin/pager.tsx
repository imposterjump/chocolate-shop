import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

type Props = { page: number; pages: number; hrefOf: (page: number) => string };

/** "Previous page", "Page 2 of 7", "Next page" below a long list. Nothing when it has one page. */
export async function Pager({ page, pages, hrefOf }: Props) {
  if (pages < 2) return null;
  const t = await getTranslations('admin.page');
  return (
    <p className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
      {page > 1 && (
        <Link href={hrefOf(Math.min(page - 1, pages))} rel="prev" className="text-link">
          {t('before')}
        </Link>
      )}
      <span>{t('of', { page, pages })}</span>
      {page < pages && (
        <Link href={hrefOf(page + 1)} rel="next" className="text-link">
          {t('next')}
        </Link>
      )}
    </p>
  );
}
