import { useTranslations } from 'next-intl';
import { showMoney } from '@/lib/money';
import { Icon } from './icon';

type Props = { fils: number; was?: number | null };

/** The only place that shows money. The sign is always left of the number, screen readers hear "AED" instead of it. */
export function Price({ fils, was }: Props) {
  const t = useTranslations('common.price');
  if (fils === 0) return t('free');
  return (
    <>
      <span dir="ltr" className="inline-flex items-baseline gap-[.24em] whitespace-nowrap tabular-nums">
        <Icon name="dirham" className="h-[.7em] w-[.8em]" />
        <span className="sr-only">{`${t('aed')} `}</span>
        {showMoney(fils)}
      </span>
      {was != null && (
        <s className="ms-[.55em] whitespace-nowrap tabular-nums decoration-1 opacity-[.84]">
          <span className="sr-only">{` ${t('was')} ${t('aed')} `}</span>
          {showMoney(was)}
        </s>
      )}
    </>
  );
}
