'use client';

import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { focusOn } from '@/components/ui/focus-on-change';
import { LinkButton, TextLink } from '@/components/ui/link-button';
import { authClient } from '@/lib/auth-client';

const WORDS = { saved: 'admin.save.saved', old: 'admin.reset.old', again: 'admin.reset.again' } as const;

/** The page behind the link in the email. The link works once and for 24 hours. */
export function Reset({ token, isOld }: { token?: string; isOld: boolean }) {
  const t = useTranslations();
  const [state, setState] = useState<'open' | keyof typeof WORDS>(isOld ? 'old' : token ? 'open' : 'again');
  const [problem, setProblem] = useState<'errors.VALIDATION' | 'errors.UNKNOWN'>();
  const [isBusy, start] = useTransition();

  // Whoever has the link has the account: it does not stay in the address and in the history
  useEffect(() => history.replaceState(history.state, '', location.pathname), []);
  useEffect(() => {
    if (state !== 'open') focusOn(''); // the form with the pressed button is gone
  }, [state]);

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const newPassword = String(new FormData(event.currentTarget).get('password'));
    start(async () => {
      const { error } = await authClient.resetPassword({ newPassword, token });
      if (!error) return setState('saved');
      if (error.code === 'INVALID_TOKEN' || error.code === 'USER_NOT_FOUND') return setState('old');
      setProblem(error.status === 400 ? 'errors.VALIDATION' : 'errors.UNKNOWN');
    });
  };
  if (state !== 'open') {
    return (
      <>
        <p className="my-6">{t(WORDS[state])}</p>
        <LinkButton href="/admin/login">{t('admin.login.button')}</LinkButton>
        {state !== 'saved' && <TextLink href="/admin/forgot">{t('admin.login.forgot')}</TextLink>}
      </>
    );
  }
  return (
    <form method="post" onSubmit={save}>
      <Field
        label={t('admin.login.password')}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={12}
        dir="ltr"
        required
        hint={t('admin.reset.hint')}
        error={problem && t(problem)}
      />
      <Button type="submit" busy={isBusy}>
        {t('admin.reset.button')}
      </Button>
    </form>
  );
}
