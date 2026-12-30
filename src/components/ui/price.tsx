import { useTranslations } from 'next-intl';
import { showMoney } from '@/lib/money';
import { Icon } from './icon';

type Props = {
  fils: number;
  was?: number | null;
  /** A sum of sales: without any it is 0, not "free" */
  isSum?: boolean;
};

/** The only place that shows money. The sign is always left of the number. Screen readers hear the word instead. */
export function Price({ fils, was, isSum }: Props) {
  const t = useTranslations('common.price');
  if (fils === 0 && !isSum) return t('free');
  const spoken = (amount: number) => t('aed', { amount: showMoney(amount) });
  return (
    <>
      <span className="sr-only">{was == null ? spoken(fils) : `${spoken(fils)} ${t('was')} ${spoken(was)}`}</span>
      <span
        aria-hidden="true"
        dir="ltr"
        className="inline-flex items-baseline gap-[.24em] whitespace-nowrap tabular-nums"
      >
        {fils < 0 && '−'}
        <Icon name="dirham" className="h-[.7em] w-[.8em]" />
        {showMoney(Math.abs(fils))}
      </span>
      {was != null && (
        <s aria-hidden="true" className="ms-[.55em] whitespace-nowrap tabular-nums decoration-1 opacity-[.84]">
          {showMoney(was)}
        </s>
      )}
    </>
  );
}
