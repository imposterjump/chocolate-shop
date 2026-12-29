import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { OptionRow, Options } from '@/components/ui/option-row';
import type { Part } from './part';
import { Wrong } from './wrong';

/** "Payment". Without a real gateway the shop takes only cash, then it is a sentence and no question. */
export function How({ draft, change, hasCard, news }: Part & { hasCard: boolean; news?: ReactNode }) {
  const t = useTranslations('checkout.how');
  const cash = {
    label: t(draft.isPickup ? 'cashPickup' : 'cash'),
    hint: draft.isForOther && !draft.isPickup && t('cashOther'),
  };
  return (
    <section>
      <Options question={<h2 className="display">{t('title')}</h2>} hint={news && <Wrong>{news}</Wrong>}>
        {hasCard ? (
          <>
            <OptionRow
              {...cash}
              type="radio"
              name="payment"
              checked={draft.payment === 'CASH'}
              onChange={() => change({ payment: 'CASH' })}
            />
            <OptionRow
              type="radio"
              name="payment"
              label={t('card')}
              checked={draft.payment === 'CARD'}
              onChange={() => change({ payment: 'CARD' })}
            />
          </>
        ) : (
          <OptionRow {...cash} />
        )}
      </Options>
    </section>
  );
}
