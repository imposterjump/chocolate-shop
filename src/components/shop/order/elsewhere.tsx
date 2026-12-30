import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Fold } from '@/components/ui/fold';
import { Contact } from '../contact';
import { Find } from './find';

/** For an order that is not in the list: its number with the email, or somebody who helps (FR-ORD-04, 09). */
export async function Elsewhere({ isOpen, children }: { isOpen?: boolean; children?: ReactNode }) {
  const t = await getTranslations();
  return (
    <section className="grid gap-6">
      <Fold title={t('account.device.other')} isOpen={isOpen}>
        <Find />
      </Fold>
      {children}
      <p className="flex flex-wrap gap-x-6 gap-y-3">
        {t('account.device.help')}
        <Contact className="text-link" />
      </p>
    </section>
  );
}
