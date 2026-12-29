'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { answerOf } from '@/lib/result';
import type { CartLine, Quote } from '@/lib/types';
import { getQuote } from '@/server/actions/cart';

type Question = { lines: CartLine[]; isPickup: boolean; code?: string };
type State = {
  /** The last answer. It stays while the next one is on its way */
  quote?: Quote;
  /** The lines it was asked about */
  asked?: CartLine[];
  state: 'ASKING' | 'READY' | 'OFFLINE';
};

/** What the cart costs: asked at once, then 250 ms after its last change. Without an answer again every 5 seconds. */
export function useQuote(question: Question) {
  const [answer, setAnswer] = useState<State>({ state: 'ASKING' });
  const [turn, setTurn] = useState(0);
  const wait = useRef(0);
  const ask = useEffectEvent(async () => ({ asked: question.lines, news: await answerOf(getQuote(question)) }));
  // The price that was seen last changes nothing
  const wanted =
    question.lines.length > 0 && JSON.stringify(question, (name, value) => (name === 'seenFils' ? undefined : value));

  // biome-ignore lint/correctness/useExhaustiveDependencies: another turn asks the same question again
  useEffect(() => {
    if (!wanted) return;
    let isOver = false; // an older answer that arrives late counts no more
    const look = async () => {
      const { asked, news } = await ask();
      if (isOver) return;
      if (news.ok) return setAnswer({ quote: news.data, asked, state: 'READY' });
      setAnswer((before) => ({ ...before, state: 'OFFLINE' }));
      clock = setTimeout(look, 5000);
    };
    setAnswer((before) => ({ ...before, state: 'ASKING' }));
    let clock = setTimeout(look, wait.current);
    wait.current = 250;
    return () => {
      isOver = true;
      clearTimeout(clock);
    };
  }, [wanted, turn]);

  const again = () => {
    setAnswer((before) => ({ ...before, state: 'ASKING' })); // at once: whoever waits for the answer must not take the old one
    setTurn(turn + 1);
  };
  return { ...answer, again };
}
