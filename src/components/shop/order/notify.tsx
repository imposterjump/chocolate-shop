'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { canNotify, isApplePhone, isFollowed, rememberFollowed, thisDevice, thisEndpoint } from '@/lib/device';
import { isInAppBrowser } from '@/lib/in-app-browser';
import { answerOf, type ErrorCode } from '@/lib/result';
import { followOrder } from '@/server/actions/order';

/** What can be said or asked on this device. Null: nothing, the emails tell the same. */
type State = 'ask' | 'on' | 'denied' | 'iphone' | null;

async function stateOf(number: number): Promise<State> {
  if (isInAppBrowser(navigator.userAgent)) return null;
  if (!canNotify()) return isApplePhone() ? 'iphone' : null;
  if (Notification.permission === 'denied') return 'denied';
  return isFollowed(number) && (await thisEndpoint()) ? 'on' : 'ask';
}

type Props = {
  token: string;
  number: number;
  pushKey: string;
  isPickup: boolean;
  /** What the server takes this browser for, so that nothing moves when the page starts */
  first: State;
};

/** "Tell me when it leaves". The browser asks for its permission only after this was pressed (FR-NTF-02). */
export function Notify({ token, number, pushKey, isPickup, first }: Props) {
  const t = useTranslations();
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState(first);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<ErrorCode>();
  useEffect(() => {
    void stateOf(number).then(setState);
  }, [number]);

  const ask = async () => {
    setIsBusy(true);
    setError(undefined);
    const device = await thisDevice(pushKey);
    const answer = device && (await answerOf(followOrder({ token, device })));
    setIsBusy(false);
    if (answer && !answer.ok) return setError(answer.error.code);
    if (answer) rememberFollowed(number);
    // Whoever has closed the question without an answer may be asked again
    else if (Notification.permission === 'default') return;
    setState(answer ? 'on' : 'denied');
    box.current?.focus({ preventScroll: true }); // the button is gone
  };
  if (!state) return null;
  return (
    <div ref={box} tabIndex={-1} className="mt-5 grid min-h-13.5 content-center gap-3 outline-none">
      {state === 'ask' ? (
        <>
          <Button busy={isBusy} onClick={ask}>
            {t(isPickup ? 'order.notify.askPickup' : 'order.notify.ask')}
          </Button>
          <p role="alert" className="font-medium text-danger empty:hidden">
            {error && t(`errors.${error}`)}
          </p>
        </>
      ) : (
        <p className="max-w-[36ch]">{t(`order.notify.${state}`)}</p>
      )}
    </div>
  );
}
