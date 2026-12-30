import { useTranslations } from 'next-intl';
import type { Quote } from '@/lib/types';

/** "2 more items and delivery is free", or that it is. Nothing as long as nothing can be bought. */
export function useWay(quote?: Quote) {
  const t = useTranslations('cart');
  if (!quote?.itemCount) return;
  return quote.itemsUntilFree > 0 ? t('toFree', { count: quote.itemsUntilFree }) : t('isFree');
}
