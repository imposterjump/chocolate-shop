'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { focusOn } from '@/components/ui/focus-on-change';
import { TextLink } from '@/components/ui/link-button';
import { toast } from '@/components/ui/toast';
import { answerOf } from '@/lib/result';
import { apart } from '@/lib/words';
import { takeCode } from '@/server/actions/admin/codes';

type Props = { clientId: string; codeId: string; code: string };

/** Takes one code back. It asks first: afterwards the next line stands where this one was pressed (FR-ACL-03). */
export function TakeCode({ clientId, codeId, code }: Props) {
  const t = useTranslations();
  const [isAsked, setIsAsked] = useState(false);
  const [isBusy, setIsBusy] = useState(false); // no transition: it would hold back "no answer" while the network is silent
  const close = () => isBusy || setIsAsked(false);
  const take = async () => {
    setIsBusy(true);
    const answer = await answerOf(takeCode({ clientId, codeId }));
    setIsBusy(false);
    setIsAsked(false);
    if (!answer.ok) return toast(t(`errors.${answer.error.code}`));
    toast(t('admin.clients.taken', { code: apart(code) }));
    focusOn(''); // the line is gone
  };
  return (
    <>
      <TextLink onClick={() => setIsAsked(true)}>{t('admin.clients.take')}</TextLink>
      {isAsked && (
        <Dialog
          title={t('admin.clients.takeTitle', { code: apart(code) })}
          text={t('admin.clients.takeText')}
          onClose={close}
        >
          <Button kind="quiet" onClick={close}>
            {t('admin.clients.leave')}
          </Button>
          <Button busy={isBusy} onClick={take}>
            {t('admin.clients.take')}
          </Button>
        </Dialog>
      )}
    </>
  );
}
