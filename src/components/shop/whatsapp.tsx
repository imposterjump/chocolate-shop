import { getTranslations } from 'next-intl/server';
import { getSettings } from '@/server/queries/settings';

/** Opens a chat with the shop. Missing as long as the owner has given no number. */
export async function WhatsApp({ className }: { className?: string }) {
  const [t, { whatsapp }] = await Promise.all([getTranslations('common.footer'), getSettings()]);
  if (!whatsapp) return null;
  return (
    <a href={`https://wa.me/${whatsapp.replace('+', '')}`} target="_blank" rel="noreferrer" className={className}>
      {t('whatsapp')}
    </a>
  );
}
