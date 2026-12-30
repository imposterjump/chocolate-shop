import { getTranslations } from 'next-intl/server';
import { showPhone } from '@/lib/phone';
import { getSettings } from '@/server/queries/settings';
import { WhatsApp } from './whatsapp';

/** Somebody to talk to (FR-ORD-09). Wide screens show the number itself, because nobody can press a call there. */
export async function Contact({ className }: { className?: string }) {
  const [t, { phone }] = await Promise.all([getTranslations('common.do'), getSettings()]);
  return (
    <>
      <WhatsApp className={className} />
      <a href={`tel:${phone}`} className={className}>
        <span className="md:hidden">{t('call')}</span>
        <bdi dir="ltr" className="max-md:hidden">
          {showPhone(phone)}
        </bdi>
      </a>
    </>
  );
}
