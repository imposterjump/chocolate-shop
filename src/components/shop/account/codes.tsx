import { getLocale, getTranslations } from 'next-intl/server';
import { Fragment } from 'react';
import { Price } from '@/components/ui/price';
import { dubaiDay, showDay } from '@/lib/dates';
import type { AccountCode } from '@/server/queries/account';
import { UseCode } from './use-code';

/** The codes of an account: what each one does, under which condition and until when (FR-ACC-03). */
export async function Codes({ codes, now }: { codes: AccountCode[]; now: Date }) {
  const [t, locale] = await Promise.all([getTranslations('account.codes'), getLocale()]);
  const aed = (fils: number) => ({ price: () => <Price fils={fils} /> });
  const says = ({ type, value, maxDiscountFils, minSubtotalFils, endsAt }: AccountCode) =>
    [
      type === 'PERCENT' ? t('percent', { value }) : t.rich('fixed', aed(value)),
      maxDiscountFils && t.rich('max', aed(maxDiscountFils)),
      minSubtotalFils > 0 && t.rich('min', aed(minSubtotalFils)),
      endsAt && t('until', { date: showDay(dubaiDay(endsAt), locale, now) }),
    ].filter(Boolean);
  return (
    <ul className="past">
      {codes.map((code) => (
        <li key={code.id}>
          <b dir="ltr">{code.code}</b>
          <span>
            {says(code).map((part, n) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: nothing moves
              <Fragment key={n}>
                {n > 0 && (locale === 'ar' ? '، ' : ', ')}
                {part}
              </Fragment>
            ))}
          </span>
          <UseCode code={code.code} />
        </li>
      ))}
    </ul>
  );
}
