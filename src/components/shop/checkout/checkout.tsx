'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useRouter } from '@/i18n/navigation';
import { answerOf } from '@/lib/result';
import { reopenOrder } from '@/server/actions/checkout';
import { changeCart, readCart } from '../cart/use-cart';
import { Form } from './form';
import type { Shop } from './part';

/**
 * Cart and answers are known to the browser alone, until it has read them there are only shapes. If an order was placed
 * from this cart already, somebody has come back from its payment page: an unpaid one is let go, any other one is shown
 * (ARCHITECTURE 7.4, step 9).
 */
export function Checkout(shop: Shop) {
  const t = useTranslations();
  const router = useRouter();
  // Only on opening, never because another tab has just ordered: that would cancel what is being paid there
  const [isOpen, setIsOpen] = useState(false);
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const shut = ({ persisted }: PageTransitionEvent) => persisted && setIsOpen(false); // back from another site
    addEventListener('pageshow', shut);
    return () => removeEventListener('pageshow', shut);
  }, []);

  useEffect(() => {
    if (isOpen) return;
    let isOver = false;
    const look = async () => {
      const { ordered } = readCart();
      if (!ordered) return setIsOpen(true);
      const answer = await answerOf(reopenOrder({ token: ordered }));
      if (isOver) return;
      setIsSlow(!answer.ok);
      if (!answer.ok) clock = setTimeout(look, 5000);
      else if (answer.data === 'ORDERED') router.replace(`/orders/${ordered}`);
      else {
        changeCart({ ordered: undefined, taken: undefined });
        router.refresh(); // its place and its boxes are free again
        setIsOpen(true);
      }
    };
    let clock = setTimeout(look);
    return () => {
      isOver = true;
      clearTimeout(clock);
    };
  }, [isOpen, router]);

  if (isOpen) return <Form {...shop} onReopen={() => setIsOpen(false)} />;
  return (
    <div role="status">
      {isSlow ? (
        <p className="mb-5 font-medium">{t('checkout.waiting')}</p>
      ) : (
        <span className="sr-only">{t('common.loading')}</span>
      )}
      <Skeleton className="h-[60svh] w-full" />
    </div>
  );
}
