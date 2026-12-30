import { headers } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import { LinkButton, TextLink } from '@/components/ui/link-button';
import { env } from '@/lib/env';
import { isInAppBrowser } from '@/lib/in-app-browser';
import { addressOf } from '@/lib/next';
import { signInWays } from '@/server/queries/providers';
import { CopyLink } from './copy-link';
import { SignInWith } from './sign-in-with';

type Props = {
  /** Where to go afterwards */
  next: string;
  /** Somebody came back from Google or Apple without being signed in */
  isBack: boolean;
};

/** Google, Apple or a guest, for whoever has pressed "Sign in" (FR-ENT-01). Nobody is asked on arrival. */
export async function Welcome({ next, isBack }: Props) {
  const [t, all, locale, head] = await Promise.all([
    getTranslations('home.welcome'),
    getTranslations(),
    getLocale(),
    headers(),
  ]);
  const isInApp = isInAppBrowser(head.get('user-agent'));
  const goOn = next.startsWith('/account') ? '/' : next; // the account would only ask a guest to sign in again
  return (
    <div className="slab slab-side">
      <h2 className="display [--fs:2.1rem] md:[--fs:clamp(2.2rem,1.4rem+1.7vw,3.1rem)]">{t('title')}</h2>
      <p role={isBack ? 'status' : undefined} className="mt-2 max-w-[36ch] md:mt-3.5">
        {t(isBack ? 'cancelled' : 'text')}
      </p>
      <div className={`mt-5 grid gap-2.5 md:mt-7 ${isInApp ? '' : 'choice'}`}>
        {isInApp ? (
          <>
            <LinkButton href={goOn}>{t('guest')}</LinkButton>
            <p className="mt-2">{t('inApp')}</p>
            <CopyLink
              address={env.APP_URL + addressOf(locale, next)}
              texts={{ copy: all('common.do.copyLink'), copied: all('common.do.copied') }}
            />
          </>
        ) : (
          signInWays().map((way, n) => (
            <SignInWith
              key={way}
              kind={n === 0 ? 'main' : 'quiet'}
              way={way}
              next={next}
              locale={locale}
              problem={all('errors.UNKNOWN')}
            >
              {t(way)}
            </SignInWith>
          ))
        )}
      </div>
      {!isInApp && (
        <p className="mt-4 text-center">
          <TextLink href={goOn}>{t('guest')}</TextLink>
        </p>
      )}
    </div>
  );
}
