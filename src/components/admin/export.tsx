import { getLocale, getTranslations } from 'next-intl/server';

/** Everything of this page as an Excel file. "download" says that the page stays, so nobody is asked about leaving. */
export async function Export({ what }: { what: 'orders' | 'clients' | 'stock' }) {
  const [t, locale] = await Promise.all([getTranslations('admin'), getLocale()]);
  return (
    <a href={`/api/export/${what}?lang=${locale}`} download className="text-link">
      {t('export')}
    </a>
  );
}
