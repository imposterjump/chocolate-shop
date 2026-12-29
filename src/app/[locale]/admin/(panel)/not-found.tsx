import { useTranslations } from 'next-intl';

export { generateMetadata } from '../../(shop)/not-found';

/** The way on stands beside it: all pages of the admin. */
export default function NotFound() {
  return (
    <div className="sheet">
      <h1>{useTranslations('common.notFound')('title')}</h1>
    </div>
  );
}
