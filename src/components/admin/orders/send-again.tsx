'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { answerOf, type ErrorCode } from '@/lib/result';
import { sendMessage } from '@/server/actions/admin/orders';

type Props = {
  id: string;
  message: Parameters<typeof sendMessage>[0]['message'];
  /** The customer has not got it */
  isMissing: boolean;
  subject: string;
};

/** One email that can be sent again. How that went stands in the history below, as after the first time (FR-NTF-04). */
export function SendAgain({ id, message, isMissing, subject }: Props) {
  const t = useTranslations();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<ErrorCode>();
  const send = async () => {
    setIsBusy(true);
    setError(undefined);
    const answer = await answerOf(sendMessage({ id, message }));
    setIsBusy(false);
    if (!answer.ok) setError(answer.error.code);
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
      <p role="status" className={isMissing ? 'font-medium text-danger' : 'text-muted'}>
        {t(isMissing ? 'admin.log.mailFailed' : 'admin.one.mail', { subject })}
      </p>
      <Button kind="quiet" busy={isBusy} onClick={send}>
        {t('admin.one.resend')}
      </Button>
      <p role="alert" className="basis-full font-medium text-danger empty:hidden">
        {error && t(`errors.${error}`)}
      </p>
    </div>
  );
}
