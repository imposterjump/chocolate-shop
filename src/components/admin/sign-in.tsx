'use client';

import { useTranslations } from 'next-intl';
import { type FormEvent, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

/** One answer for a wrong email, a wrong password and an account that is switched off: nobody learns who has one. */
export function SignIn() {
  const t = useTranslations();
  const router = useRouter();
  const [problem, setProblem] = useState('');
  const [isBusy, start] = useTransition();

  const signIn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = event.currentTarget.querySelector<HTMLInputElement>('[name="password"]');
    start(async () => {
      const { error } = await authClient.signIn.email({
        email: String(form.get('email')),
        password: String(form.get('password')),
      });
      if (!error) return start(() => router.replace('/admin'));
      const wrong = error.status === 429 ? 'admin.login.tooMany' : 'admin.login.wrong';
      setProblem(t(error.status >= 400 && error.status < 500 ? wrong : 'errors.UNKNOWN'));
      password?.focus(); // Safari does not do it with select()
      password?.select(); // one sees only dots, the next try would be typed behind this one
    });
  };
  // post: whoever is faster than the script would otherwise find the password in the address
  return (
    <form method="post" onSubmit={signIn}>
      <Field
        label={t('admin.login.email')}
        name="email"
        type="email"
        autoComplete="username"
        enterKeyHint="next"
        dir="ltr"
        required
      />
      <Field
        label={t('admin.login.password')}
        name="password"
        type="password"
        autoComplete="current-password"
        dir="ltr"
        required
        error={problem}
      />
      <Button type="submit" busy={isBusy}>
        {t('admin.login.button')}
      </Button>
    </form>
  );
}
