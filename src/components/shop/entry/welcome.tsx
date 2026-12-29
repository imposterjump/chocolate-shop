import { headers } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import { env } from '@/lib/env';
import { isInAppBrowser } from '@/lib/in-app-browser';
import { addressOf } from '@/lib/next';
import { continueAsGuest } from '@/server/actions/entry';
import { signInWays } from '@/server/queries/providers';
import { CopyLink } from './copy-link';
import { GuestButton } from './guest-button';
import { SignInWith } from './sign-in-with';

type Props = {
  /** Where to go afterwards */
  next: string;
  /** Somebody came back from Google or Apple without being signed in */
  isBack: boolean;
  /** On its own page, which a guest leaves too */
  isPage?: boolean;
};

/** Google, Apple or a guest, on the slab of a stage (FR-ENT-01). Nothing here ever stands between somebody and a chocolate. */
export async function Welcome({ next, isBack, isPage }: Props) {
  const [t, all, locale, head] = await Promise.all([
    getTranslations('home.welcome'),
    getTranslations(),
    getLocale(),
    headers(),
  ]);
  const isInApp = isInAppBrowser(head.get('user-agent'));
  const guest = (
    <form action={continueAsGuest} className="grid">
      <input type="hidden" name="next" value={next} />
      {/* On the landing page too, if "error" stands in its address: it would show this slab again */}
      {(isPage || isBack) && <input type="hidden" name="leaves" />}
      <GuestButton>{t('guest')}</GuestButton>
    </form>
  );
  return (
    <div className="slab slab-side">
      <h2 className="display [--fs:2.1rem] md:[--fs:clamp(2.2rem,1.4rem+1.7vw,3.1rem)]">{t('title')}</h2>
      <p role={isBack ? 'status' : undefined} className="mt-2 max-w-[36ch] md:mt-3.5">
        {t(isBack ? 'cancelled' : 'text')}
      </p>
      <div className={`mt-5 grid gap-2.5 md:mt-7 ${isInApp ? '' : 'choice'}`}>
        {isInApp ? (
          <>
            {guest}
            <p className="mt-2">{t('inApp')}</p>
            <CopyLink
              address={env.APP_URL + addressOf(locale, next)}
              texts={{ copy: all('common.do.copyLink'), copied: all('common.do.copied') }}
            />
          </>
        ) : (
          <>
            {signInWays().map((way) => (
              <SignInWith key={way} way={way} next={next} locale={locale} problem={all('errors.UNKNOWN')}>
                {t(way)}
              </SignInWith>
            ))}
            {guest}
          </>
        )}
      </div>
    </div>
  );
}
