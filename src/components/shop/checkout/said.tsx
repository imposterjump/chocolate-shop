import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { TextLink } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import type { Emirate } from '@/generated/prisma/enums';
import { showDay } from '@/lib/dates';
import type { Refused } from './use-order';

/** What the shop has answered instead of an order or a discount, in words. */
export function Said({ code, details = {}, now }: Refused & { now: Date }) {
  const t = useTranslations();
  const locale = useLocale();
  if (code === 'NO_ANSWER') return t('checkout.noAnswer');
  if (code === 'ARRIVED') {
    const link = (words: ReactNode) => <TextLink href={`/orders/${details.token}`}>{words}</TextLink>;
    return t.rich('checkout.arrived', { link });
  }
  const price = (name: string) => () => <Price fils={Number(details[name])} />;
  if (code === 'PRICE_CHANGED') return t.rich('checkout.changed', { was: price('wasFils'), now: price('totalFils') });
  return t.rich(`errors.${code}`, {
    ...details,
    ...(details.place && { place: t(`common.emirate.${details.place as Emirate}`) }),
    ...(details.date && { date: showDay(String(details.date), locale, now) }),
    min: price('minFils'),
    missing: price('missingFils'),
  });
}
