import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from '@/components/ui/toast';
import type { OrderStatus } from '@/generated/prisma/enums';
import { dubaiMinute, showClock } from '@/lib/dates';
import { answerOf, type Failure } from '@/lib/result';
import type { When } from '@/lib/types';
import { moveOrder } from '@/server/actions/admin/orders';

export type Shown = { id: string; number: number; status: OrderStatus };

/**
 * Says why something about an order was not done. Whoever was faster is named, and that not where one has pressed: with the
 * old status the button goes too.
 */
export function useSayFailure(setError: (text: string) => void) {
  const t = useTranslations();
  const locale = useLocale();
  return ({ code, details = {} }: Failure) => {
    const time = details.time ? showClock(dubaiMinute(new Date(details.time)), locale) : '';
    const name = details.name || t(details.by === 'CUSTOMER' ? 'admin.log.customer' : 'admin.log.system');
    (code === 'STATUS_CHANGED' ? toast : setError)(t(`errors.${code}`, { ...details, time, name }));
  };
}

/** Changes the status of the order as this page has shown it. If somebody was faster, nothing is changed. */
export function useMove({ id, status: expected }: Shown) {
  const t = useTranslations('admin.change');
  const [isMoving, setIsMoving] = useState(false); // no transition: it would hold back "no answer" while the network is silent
  const [error, setError] = useState<string>();
  const say = useSayFailure(setError);
  const move = async (to: OrderStatus, more: { tell: boolean; when?: When; note?: string }) => {
    if (isMoving) return false;
    setIsMoving(true);
    setError(undefined);
    const answer = await answerOf(moveOrder({ id, expected, to, ...more }));
    setIsMoving(false);
    if (!answer.ok) say(answer.error);
    else if (answer.data.told.length > 0) {
      toast([t('done'), ...answer.data.told.map((what) => t(what === 'CODE_LIMIT' ? 'code' : 'full'))].join(' '));
    }
    return answer.ok;
  };
  return { isMoving, error, setError, move };
}
