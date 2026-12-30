'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextLink } from '@/components/ui/link-button';
import { type LoadedDialog, loadDialog } from '@/components/ui/load-dialog';
import { authClient } from '@/lib/auth-client';
import { dropDraft } from '@/lib/checkout';
import { forgetDevice } from '@/lib/device';
import { answerOf, type ErrorCode } from '@/lib/result';
import { deleteAccount } from '@/server/actions/account';

/** "Sign out" and "Delete my account" (FR-ACC-05). Both take along what this browser knows about the person. */
export function Leave({ isRunning }: { isRunning: boolean }) {
  const t = useTranslations();
  const home = `/${useLocale()}`;
  const [Dialog, setDialog] = useState<LoadedDialog>();
  const [isBusy, setIsBusy] = useState(false); // no transition: it would hold back "no answer" while the network is silent
  const [isGone, setIsGone] = useState(false);
  const [error, setError] = useState<ErrorCode>();
  // A whole page: nothing of this account stays in the memory of the browser
  const leave = (to = '') => location.replace(`${home}${to}`);
  const seeAll = () => leave('/shop');

  const signOut = async () => {
    setError(undefined);
    const { error } = await authClient.signOut();
    if (error) return setError('UNKNOWN');
    dropDraft();
    await forgetDevice();
    leave();
  };
  const open = async () => {
    setError(undefined);
    const loaded = await loadDialog();
    setDialog(() => loaded);
  };
  const remove = async () => {
    setIsBusy(true);
    const answer = await answerOf(deleteAccount({}));
    if (answer.ok) {
      dropDraft();
      await forgetDevice();
      setIsGone(true);
    }
    setIsBusy(false);
    // Nobody waits for it: it takes away the cookies, also the one of an order that was placed as a guest
    if (answer.ok) return void authClient.signOut();
    setDialog(undefined);
    setError(answer.error.code);
  };
  const close = () => isBusy || setDialog(undefined);
  const says = [isRunning && t('account.delete.running'), t('account.delete.text')].filter(Boolean).join(' ');
  return (
    <>
      <TextLink onClick={signOut}>{t('account.signOut')}</TextLink>
      <TextLink onClick={open}>{t('account.delete.link')}</TextLink>
      <span role="alert" className="basis-full font-medium text-danger empty:hidden">
        {error && t(`errors.${error}`)}
      </span>
      {Dialog &&
        (isGone ? (
          <Dialog title={t('account.delete.done')} text={t('account.delete.doneText')} onClose={seeAll}>
            <Button onClick={seeAll}>{t('common.do.seeAll')}</Button>
          </Dialog>
        ) : (
          <Dialog title={t('account.delete.title')} text={says} onClose={close}>
            <Button onClick={close}>{t('account.delete.keep')}</Button>
            <Button kind="quiet" busy={isBusy} onClick={remove}>
              {t('account.delete.link')}
            </Button>
          </Dialog>
        ))}
    </>
  );
}
