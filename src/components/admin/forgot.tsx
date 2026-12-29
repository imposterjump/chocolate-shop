'use client';

import { useTranslations } from 'next-intl';
import { type FormEvent, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { authClient } from '@/lib/auth-client';

/** The answer is the same whether the email belongs to the team or not. */
export function Forgot() {
  const t = useTranslations();
  const [status, setStatus] = useState<number>();
  const [isBusy, start] = useTransition();

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email'));
    start(async () => {
      const { error } = await authClient.requestPasswordReset({ email });
      setStatus(error ? error.status : 200);
    });
  };
  return (
    <form method="post" onSubmit={send}>
      <Field
        label={t('admin.login.email')}
        name="email"
        type="email"
        autoComplete="username"
        dir="ltr"
        required
        error={status && status !== 200 && t(status === 429 ? 'admin.login.tooMany' : 'errors.UNKNOWN')}
      />
      <Button type="submit" busy={isBusy}>
        {t('admin.forgot.button')}
      </Button>
      <p role="status">{status === 200 && t('admin.forgot.done')}</p>
    </form>
  );
}
