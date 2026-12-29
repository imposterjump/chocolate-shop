import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { getSettings } from '@/server/queries/settings';
import { WhatsApp } from '../whatsapp';

/** WhatsApp, and "Call us" where it is wanted or where there is no WhatsApp. */
export async function Contact({ hasCall, children }: { hasCall: boolean; children?: ReactNode }) {
  const [t, { whatsapp, phone }] = await Promise.all([getTranslations('common.do'), getSettings()]);
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-3">
      <WhatsApp className="text-link" />
      {(hasCall || !whatsapp) && (
        <a href={`tel:${phone}`} className="text-link">
          {t('call')}
        </a>
      )}
      {children}
    </div>
  );
}
