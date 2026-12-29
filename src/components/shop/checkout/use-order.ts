import { useLocale } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState, useTransition } from 'react';
import { useRouter } from '@/i18n/navigation';
import { SENT } from '@/lib/checkout';
import { newKey } from '@/lib/key';
import { answerOf, type Failure } from '@/lib/result';
import { forget, recall, remember } from '@/lib/session';
import type { CartLine } from '@/lib/types';
import { sendOrder } from '@/server/actions/checkout';
import { changeCart } from '../cart/use-cart';
import type { useQuote } from '../cart/use-quote';

type Order = Omit<Parameters<typeof sendOrder>[0], 'key' | 'locale' | 'lines'> & { lines: CartLine[] };
/** What was sent and got no answer. Its order is empty once another one went with the same key */
type Sent = { key: string; order: string };
/**
 * Why it was not placed. UNKNOWN: nobody knows whether it was. ARRIVED: this one was not, but one that was sent before and
 * got no answer
 */
export type Refused = Omit<Failure, 'code'> & { code: Failure['code'] | 'ARRIVED' };

const refusalOf = (answer: Awaited<ReturnType<typeof sendOrder>>): Refused =>
  answer.ok ? { code: 'ARRIVED', details: { token: answer.data.token } } : answer.error;

/**
 * Sends the order. Its key belongs to one try: as long as nobody knows how that ended, the same key goes again, also after
 * a reload, and the shop answers with the order that is there already (ARCHITECTURE 7.4, step 1). If something else was
 * chosen meanwhile, that is not what they have agreed to now: they are told, and decide themselves. After every other
 * refusal something is different in the shop: times, places, prices and stock are read again, then onRead leads there.
 */
export function useOrder({ state, again }: ReturnType<typeof useQuote>, onRead: () => void) {
  const router = useRouter();
  const locale = useLocale();
  const [before] = useState((): Sent | null => JSON.parse(recall(SENT) ?? 'null'));
  const open = useRef(before);
  const [isSending, setIsSending] = useState(false);
  const [isReading, startReading] = useTransition();
  const [isLeading, setIsLeading] = useState(false);
  const [refused, setRefused] = useState<Refused | undefined>(before ? { code: 'UNKNOWN' } : undefined);

  const read = useEffectEvent(onRead);
  useEffect(() => {
    if (!isLeading || isReading || state !== 'READY') return;
    setIsLeading(false);
    read();
  }, [isLeading, isReading, state]);

  /** Undefined: it is placed, and this page is about to go. */
  const send = async (order: Order): Promise<Refused | undefined> => {
    const content = JSON.stringify(order);
    const { key, order: first } = open.current ?? { key: newKey(), order: content };
    const isSame = first === content;
    open.current = { key, order: isSame ? content : '' };
    remember(SENT, JSON.stringify(open.current));
    setIsSending(true);
    setRefused(undefined);
    const answer = await answerOf(sendOrder({ ...order, key, locale }));
    const isKnown = answer.ok || !['UNKNOWN', 'RATE_LIMITED'].includes(answer.error.code);
    if (isKnown) {
      open.current = null;
      forget(SENT);
    }
    const isOther = answer.ok && answer.data.isOld && !isSame;
    if (answer.ok && !isOther) {
      changeCart({ ordered: answer.data.token, taken: order.lines });
      location.assign(answer.data.next); // the page of a gateway is on another site
      return;
    }
    const refusal = refusalOf(answer);
    setIsSending(false);
    setRefused({ ...refusal, details: { ...refusal.details, wasFils: order.totalSeenFils } });
    if (isKnown && !isOther) {
      again();
      startReading(() => router.refresh());
      setIsLeading(true);
    }
    return refusal;
  };
  /** A try without an answer. What looks sold out now may be in the order of this very person */
  const isUnsure = () => open.current !== null;
  return { isBusy: isSending || isReading || isLeading, isUnsure, refused, setRefused, send };
}
