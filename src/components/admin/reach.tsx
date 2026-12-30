import { useTranslations } from 'next-intl';
import { PhoneLink } from '@/components/ui/phone-link';

/** Calls somebody, or writes to them. Whoever has only signed in so far has given no number. */
export function Reach({ phone, email }: { phone: string | null; email: string }) {
  const t = useTranslations('common.footer');
  return (
    <p className="flex flex-wrap gap-x-6">
      {phone && (
        <>
          <PhoneLink phone={phone} />
          <a href={`https://wa.me/${phone.replace('+', '')}`} target="_blank" rel="noreferrer" className="text-link">
            {t('whatsapp')}
          </a>
        </>
      )}
      <a href={`mailto:${email}`} className="text-link">
        <bdi dir="ltr">{email}</bdi>
      </a>
    </p>
  );
}
