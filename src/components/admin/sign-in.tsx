'use client';

import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';

/** Until P2C-01 connects it nobody has an account, and that is what it says. */
export function SignIn() {
  const t = useTranslations('admin.login');
  const [isWrong, setIsWrong] = useState(false);
  const signIn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsWrong(true);
    const password = event.currentTarget.querySelector<HTMLInputElement>('[name="password"]');
    password?.focus(); // Safari does not do it with select()
    password?.select(); // one sees only dots, the next try would be typed behind this one
  };
  // post: whoever is faster than the script would otherwise find the password in the address
  return (
    <form method="post" onSubmit={signIn}>
      <Field
        label={t('email')}
        name="email"
        type="email"
        autoComplete="username"
        enterKeyHint="next"
        dir="ltr"
        required
      />
      <Field
        label={t('password')}
        name="password"
        type="password"
        autoComplete="current-password"
        dir="ltr"
        required
        error={isWrong && t('wrong')}
      />
      <Button type="submit">{t('button')}</Button>
    </form>
  );
}
