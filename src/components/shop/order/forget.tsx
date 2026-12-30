'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { focusOn } from '@/components/ui/focus-on-change';
import { TextLink } from '@/components/ui/link-button';
import { type LoadedDialog, loadDialog } from '@/components/ui/load-dialog';
import { answerOf, type ErrorCode } from '@/lib/result';
import { forgetOrders } from '@/server/actions/order';

/** "Forget these orders": asks once, because hardly anybody knows their numbers. */
export function Forget() {
  const t = useTranslations();
  const [Dialog, setDialog] = useState<LoadedDialog>();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<ErrorCode>();
  const open = async () => {
    setError(undefined);
    const loaded = await loadDialog();
    setDialog(() => loaded);
  };
  const close = () => isBusy || setDialog(undefined);
  const forget = async () => {
    setIsBusy(true);
    const answer = await answerOf(forgetOrders({})); // brings the page without them along
    setIsBusy(false);
    setDialog(undefined);
    if (answer.ok) focusOn('');
    else setError(answer.error.code);
  };
  return (
    <>
      <TextLink onClick={open}>{t('account.device.forget')}</TextLink>
      <span role="alert" className="block font-medium text-danger empty:hidden">
        {error && t(`errors.${error}`)}
      </span>
      {Dialog && (
        <Dialog title={t('account.device.forgetTitle')} text={t('account.device.forgetText')} onClose={close}>
          <Button kind="quiet" onClick={close}>
            {t('account.device.keep')}
          </Button>
          <Button busy={isBusy} onClick={forget}>
            {t('account.device.forget')}
          </Button>
        </Dialog>
      )}
    </>
  );
}
