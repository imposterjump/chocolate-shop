'use client';

import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { useRouter } from '@/i18n/navigation';
import { answerOf, type ErrorCode } from '@/lib/result';
import { findOrder } from '@/server/actions/order';

/** Number and email lead to the page of the order. Whatever does not fit gets the same answer (FR-ORD-04). */
export function Find() {
  const t = useTranslations();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<ErrorCode>();

  const find = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;
    const typed = new FormData(event.currentTarget);
    setIsBusy(true);
    setError(undefined);
    const answer = await answerOf(
      findOrder({ number: String(typed.get('number')), email: String(typed.get('email')) }),
    );
    if (answer.ok) return router.push(`/orders/${answer.data}`); // busy until this page is gone
    setIsBusy(false);
    setError(answer.error.code);
  };
  const say = (code: ErrorCode) => {
    if (code === 'VALIDATION') return t('order.find.missing');
    return t(code === 'NOT_FOUND' ? 'order.find.none' : `errors.${code}`);
  };
  return (
    <form method="post" noValidate onSubmit={find} className="grid max-w-105 gap-5 pb-7">
      <Field
        label={t('order.find.number')}
        hint={t('order.find.text')}
        name="number"
        inputMode="numeric"
        autoComplete="off"
        maxLength={40}
        dir="ltr"
      />
      <Field label={t('checkout.who.email')} name="email" type="email" autoComplete="email" maxLength={254} dir="ltr" />
      <p role="alert" className="font-medium text-danger empty:hidden">
        {error && say(error)}
      </p>
      <Button type="submit" busy={isBusy}>
        {t('order.find.do')}
      </Button>
    </form>
  );
}
