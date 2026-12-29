import { useLocale, useTranslations } from 'next-intl';
import { Fragment } from 'react';
import { Price } from '@/components/ui/price';
import { dubaiDay, showDay } from '@/lib/dates';
import type { AccountCode } from '@/server/queries/account';

/** What a code does, under which condition and until when: "10% off, at most AED 60, until 31 March". */
export function CodeWords({ code, now }: { code: AccountCode; now: Date }) {
  const t = useTranslations('account.codes');
  const locale = useLocale();
  const { type, value, maxDiscountFils, minSubtotalFils, endsAt } = code;
  const aed = (fils: number) => ({ price: () => <Price fils={fils} /> });
  const parts = [
    type === 'PERCENT' ? t('percent', { value }) : t.rich('fixed', aed(value)),
    maxDiscountFils && t.rich('max', aed(maxDiscountFils)),
    minSubtotalFils > 0 && t.rich('min', aed(minSubtotalFils)),
    endsAt && t('until', { date: showDay(dubaiDay(endsAt), locale, now) }),
  ].filter(Boolean);
  return parts.map((part, n) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: nothing moves
    <Fragment key={n}>
      {n > 0 && (locale === 'ar' ? '، ' : ', ')}
      {part}
    </Fragment>
  ));
}
