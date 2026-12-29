import { useLocale, useTranslations } from 'next-intl';
import { TextLink } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import type { Problem, QuoteLine } from '@/lib/types';

type Props = {
  problem: Problem;
  line: QuoteLine;
  /** "Take 2" */
  onSettle: (quantity: number) => void;
  onRemove: () => void;
  onWithout: (extraId: string) => void;
};

/** Why a line cannot be ordered as it is, and the one press that settles it. A new price is only told. */
export function LineProblem({ problem, line, onSettle, onRemove, onWithout }: Props) {
  const t = useTranslations('cart.problem');
  const locale = useLocale();
  if (problem.code === 'PRICE_CHANGED') {
    const price = (fils: number) => () => <Price fils={fils} />;
    return <p className="problem">{t.rich('price', { now: price(problem.nowFils), was: price(problem.wasFils) })}</p>;
  }
  if (problem.code === 'OUT_OF_STOCK' && problem.left > 0) {
    const count = problem.left;
    return (
      <p className="problem">
        {t('left', { count })} <TextLink onClick={() => onSettle(count)}>{t('take', { count })}</TextLink>
      </p>
    );
  }
  const extraId = problem.code === 'NOT_AVAILABLE' ? problem.extraId : undefined;
  const extra = line.extraNames.find((one) => one.extraId === extraId);
  const isSoldOut = problem.code === 'OUT_OF_STOCK';
  return (
    <p className="problem">
      {extra ? t('extraGone', { name: extra.name[locale] }) : t(isSoldOut ? 'soldOut' : 'gone')}{' '}
      <TextLink onClick={() => (extraId ? onWithout(extraId) : onRemove())}>{t('without')}</TextLink>
    </p>
  );
}
