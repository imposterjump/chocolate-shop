import { getTranslations } from 'next-intl/server';
import { countItems } from '@/server/queries/items';

// Placeholder. Phase 0 lists the items here, Phase 1 builds the real home page.
export default async function Home() {
  const [t, count] = await Promise.all([getTranslations(), countItems()]);
  return (
    <main>
      <h1 className="font-display">{t('home.title')}</h1>
      <p>{t('common.items', { count })}</p>
    </main>
  );
}
