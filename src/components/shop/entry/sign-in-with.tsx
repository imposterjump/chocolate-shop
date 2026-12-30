'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { Locale } from '@/i18n/routing';
import { authClient } from '@/lib/auth-client';
import { addressOf } from '@/lib/next';

type Props = {
  way: 'google' | 'apple' | 'demo';
  next: string;
  locale: Locale;
  problem: string;
  kind: 'main' | 'quiet';
  children: ReactNode;
};

/** Leads to Google or Apple. Whoever turns back there comes to this page again, with "error" in its address. */
export function SignInWith({ way, next, locale, problem, kind, children }: Props) {
  const [isBusy, setIsBusy] = useState(false);
  const [isBroken, setIsBroken] = useState(false);

  // "Back" from Google shows this page once more, still busy
  useEffect(() => {
    const again = () => setIsBusy(false);
    addEventListener('pageshow', again);
    return () => removeEventListener('pageshow', again);
  }, []);

  const signIn = async () => {
    setIsBusy(true);
    setIsBroken(false);
    const callbackURL = addressOf(locale, next);
    const here = new URL(location.href);
    for (const name of ['error', 'error_description']) here.searchParams.delete(name);
    const { error } =
      way === 'demo'
        ? await authClient.$fetch('/sign-in/demo', { method: 'POST', body: {} })
        : await authClient.signIn.social({
            provider: way,
            callbackURL,
            errorCallbackURL: here.pathname + here.search,
          });
    if (error) {
      setIsBusy(false);
      setIsBroken(true);
    } else if (way === 'demo') location.assign(callbackURL); // a whole page, as after Google
  };

  return (
    <>
      <Button kind={kind} busy={isBusy} onClick={signIn}>
        {way !== 'demo' && <Icon name={way} className="size-5" />}
        {children}
      </Button>
      {isBroken && <p role="alert">{problem}</p>}
    </>
  );
}
