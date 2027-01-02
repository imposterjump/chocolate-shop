'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { focusOn } from '@/components/ui/focus-on-change';
import { TextLink } from '@/components/ui/link-button';
import { type LoadedDialog, loadDialog } from '@/components/ui/load-dialog';
import { PhoneLink } from '@/components/ui/phone-link';
import { useRouter } from '@/i18n/navigation';
import { hasConnection } from '@/lib/connection';
import { answerOf, type ErrorCode } from '@/lib/result';
import { cancelOrder } from '@/server/actions/order';

type Props = {
  token: string;
  /** Until the team begins. After that this only says that somebody was too late */
  isPossible: boolean;
  isPaid: boolean;
  phone: string;
};

/** "Cancel order": asks once, then cancels (FR-ORD-05). */
export function Cancel({ token, isPossible, isPaid, phone }: Props) {
  const t = useTranslations();
  const { refresh } = useRouter();
  const [Dialog, setDialog] = useState<LoadedDialog>();
  const [isBusy, setIsBusy] = useState(false); // no transition: it would hold back "no answer" while the network is silent
  const [error, setError] = useState<ErrorCode>();
  const refusal = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (isPossible || !error || document.activeElement !== document.body) return;
    // The button is gone, and the focus with it
    if (error === 'TOO_LATE') refusal.current?.focus({ preventScroll: true });
    else focusOn('');
  }, [isPossible, error]);
  const open = async () => {
    setError(undefined);
    const loaded = await loadDialog();
    setDialog(() => loaded);
  };
  const cancel = async () => {
    setIsBusy(true);
    const answer = await answerOf(cancelOrder({ token }));
    setIsBusy(false);
    setDialog(undefined);
    // Also when it was too late: the page says how the order stands now
    void hasConnection().then((isThere) => isThere && refresh());
    // NOT_FOUND: it is cancelled already
    if (answer.ok || answer.error.code === 'NOT_FOUND') focusOn('')?.scrollIntoView({ block: 'center' });
    else setError(answer.error.code);
  };
  return (
    <>
      {isPossible && <TextLink onClick={open}>{t('order.change.cancel')}</TextLink>}
      <p ref={refusal} role="alert" tabIndex={-1} className="basis-full font-medium text-danger empty:hidden">
        {error === 'TOO_LATE' ? (
          <>
            {t('errors.TOO_LATE')} <PhoneLink phone={phone} />
          </>
        ) : (
          isPossible && error && t(`errors.${error}`)
        )}
      </p>
      {Dialog && (
        <Dialog
          title={t('order.cancel.title')}
          text={t(isPaid ? 'order.cancel.textPaid' : 'order.cancel.text')}
          onClose={() => isBusy || setDialog(undefined)}
        >
          <Button kind="quiet" onClick={() => isBusy || setDialog(undefined)}>
            {t('order.cancel.keep')}
          </Button>
          <Button busy={isBusy} onClick={cancel}>
            {t('order.change.cancel')}
          </Button>
        </Dialog>
      )}
    </>
  );
}
