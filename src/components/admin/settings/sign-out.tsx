'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { TextLink } from '@/components/ui/link-button';
import { toast } from '@/components/ui/toast';
import { authClient } from '@/lib/auth-client';
import { forgetDevice, notifiesFor, rememberNotifies, thisEndpoint } from '@/lib/device';
import { answerOf } from '@/lib/result';
import { removeDevice } from '@/server/actions/admin/devices';

/** Nobody reads about orders on this device who is not signed in, so that ends first. */
export function SignOut() {
  const t = useTranslations();
  const home = `/${useLocale()}/admin/login`;
  const [isBusy, setIsBusy] = useState(false);

  /** False without an answer: then one is still signed in, and it must not look like signed out. */
  async function isOut() {
    const endpoint = notifiesFor() ? await thisEndpoint() : undefined;
    if (endpoint) {
      const answer = await answerOf(removeDevice({ endpoint }));
      if (answer.ok) rememberNotifies(null);
      else if (answer.error.code !== 'NOT_ALLOWED') return false;
      else await forgetDevice(); // signed out already, so the browser has to end it
    }
    return !(await authClient.signOut()).error;
  }
  const signOut = async () => {
    setIsBusy(true);
    // The whole document: nothing of the admin stays in the memory of the browser
    if (await isOut()) return location.assign(home);
    setIsBusy(false);
    toast(t('errors.UNKNOWN'));
  };
  return (
    <TextLink onClick={signOut} busy={isBusy}>
      {t('admin.me.signOut')}
    </TextLink>
  );
}
