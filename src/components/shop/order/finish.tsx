'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { focusOn } from '@/components/ui/focus-on-change';
import { useRouter } from '@/i18n/navigation';
import { answerOf, type ErrorCode } from '@/lib/result';
import { finishPaying } from '@/server/actions/payment';

/** "Finish paying": opens a new payment page for an order that still waits. */
export function Finish({ token }: { token: string }) {
  const t = useTranslations();
  const { refresh } = useRouter();
  const [isAsking, setIsAsking] = useState(false);
  const [isReading, startReading] = useTransition();
  const [error, setError] = useState<ErrorCode>();
  useEffect(() => {
    const free = ({ persisted }: PageTransitionEvent) => persisted && setIsAsking(false); // back from another site
    addEventListener('pageshow', free);
    return () => removeEventListener('pageshow', free);
  }, []);
  const go = async () => {
    setIsAsking(true);
    setError(undefined);
    const answer = await answerOf(finishPaying({ token }));
    if (answer.ok) return location.assign(answer.data); // busy until this page is gone
    setIsAsking(false);
    if (answer.error.code !== 'NOT_FOUND') return setError(answer.error.code);
    focusOn(''); // it was cancelled, or paid in another tab, and the button goes
    startReading(refresh);
  };
  return (
    <>
      <p role="alert" className="mb-3 font-medium text-danger empty:hidden">
        {error && t(`errors.${error}`)}
      </p>
      <Button busy={isAsking || isReading} onClick={go}>
        {t('order.finish')}
      </Button>
    </>
  );
}
