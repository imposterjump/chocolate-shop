import { useTranslations } from 'next-intl';
import { Price } from '@/components/ui/price';
import { Skeleton } from '@/components/ui/skeleton';
import type { Quote } from '@/lib/types';

type Props = {
  quote?: Quote;
  state: 'ASKING' | 'READY' | 'OFFLINE';
  /** Where the delivery stands beside it. Otherwise it is told whether it is in it */
  label?: string;
};

/** What the server says it costs. While it is asked again, the last answer stays in its place, a little paler. */
export function Total({ quote, state, label }: Props) {
  const t = useTranslations('cart');
  const say = () => {
    if (state === 'OFFLINE') return <span className="text-[.9375rem] font-normal">{t('offline')}</span>;
    if (!quote) return <Skeleton className="h-10 w-24" />;
    if (quote.itemCount === 0) return null; // nothing of it can be bought
    const hasFee = quote.deliveryFeeFils > 0;
    const plain = hasFee ? 'totalWithDelivery' : 'total';
    const reduced = hasFee ? 'totalWithBoth' : 'totalWithDiscount'; // the code was given at the checkout
    return (
      <>
        <Price fils={quote.totalFils} />
        <small>{label ?? t(quote.discountFils > 0 ? reduced : plain)}</small>
      </>
    );
  };
  return (
    <div
      aria-live="polite"
      aria-busy={state === 'ASKING'}
      className={state === 'OFFLINE' ? 'total basis-full' : 'total'}
    >
      {say()}
    </div>
  );
}
