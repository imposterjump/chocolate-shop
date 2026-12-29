'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Price } from '@/components/ui/price';
import { showMoney } from '@/lib/money';
import { answerOf, type ErrorCode } from '@/lib/result';
import { giveBack } from '@/server/actions/admin/orders';

/**
 * One payment that has to be given back, and the button that says it was done on the page of the gateway (FR-AOR-08). It
 * asks first: afterwards nothing reminds anybody of this money any more.
 */
export function GiveBack({ id, fils }: { id: string; fils: number }) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<ErrorCode>();
  const open = () => {
    setError(undefined);
    setIsOpen(true);
  };
  const close = () => isBusy || setIsOpen(false);
  const done = async () => {
    setIsBusy(true);
    const answer = await answerOf(giveBack({ id }));
    setIsBusy(false);
    setIsOpen(false);
    if (!answer.ok) setError(answer.error.code);
  };
  const price = t('common.price.aed', { amount: showMoney(fils) });
  return (
    <div className="grid gap-2">
      <Button kind="quiet" onClick={open}>
        {t('admin.one.refunded')}
        <span>
          <Price fils={fils} />
        </span>
      </Button>
      <p role="alert" className="font-medium text-danger empty:hidden">
        {error && t(`errors.${error}`)}
      </p>
      {isOpen && (
        <Dialog title={t('admin.one.refundedTitle')} text={t('admin.one.refundedText', { price })} onClose={close}>
          <Button kind="quiet" onClick={close}>
            {t('admin.one.refundedNo')}
          </Button>
          <Button busy={isBusy} onClick={done}>
            {t('admin.one.refunded')}
          </Button>
        </Dialog>
      )}
    </div>
  );
}
