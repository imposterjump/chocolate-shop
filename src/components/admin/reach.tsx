import { useTranslations } from 'next-intl';
import { PhoneLink } from '@/components/ui/phone-link';

/** Calls somebody, or writes to them. */
export function Reach({ phone }: { phone: string }) {
  return (
    <p className="flex flex-wrap gap-x-6">
      <PhoneLink phone={phone} />
      <a href={`https://wa.me/${phone.replace('+', '')}`} target="_blank" rel="noreferrer" className="text-link">
        {useTranslations('common.footer')('whatsapp')}
      </a>
    </p>
  );
}
