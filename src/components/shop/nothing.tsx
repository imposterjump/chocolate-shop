import { getTranslations } from 'next-intl/server';
import { Empty } from '@/components/ui/empty';
import { Contact } from './contact';

/** As long as the owner shows no chocolate at all. */
export async function Nothing() {
  const t = await getTranslations('home');
  return (
    <div className="mt-6">
      <Empty title={t('empty')}>
        <Contact className="text-link" />
      </Empty>
    </div>
  );
}
