import { useTranslations } from 'next-intl';
import { Price } from '@/components/ui/price';
import { Skeleton } from '@/components/ui/skeleton';
import type { Quote } from '@/lib/types';

type Props = { quote?: Quote; state: 'ASKING' | 'READY' | 'OFFLINE' };

/** What the server says it costs. While it is asked again, the last answer stays in its place, a little paler. */
export function Total({ quote, state }: Props) {
  const t = useTranslations('cart');
  const say = () => {
    if (state === 'OFFLINE') return <span className="text-[.9375rem] font-normal">{t('offline')}</span>;
    if (!quote) return <Skeleton className="h-10 w-24" />;
    if (quote.itemCount === 0) return null; // nothing of it can be bought
    return (
      <>
        <Price fils={quote.totalFils} />
        <small>{t(quote.deliveryFeeFils > 0 ? 'totalWithDelivery' : 'total')}</small>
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
