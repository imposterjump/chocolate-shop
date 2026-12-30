import { headers } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import { isInAppBrowser } from '@/lib/in-app-browser';
import { signInWays } from '@/server/queries/providers';
import { currentUser } from '@/server/session';
import { SignInWith } from '../entry/sign-in-with';

type Props = {
  token: string;
  /** Somebody came back from Google or Apple without being signed in */
  isBack: boolean;
};

/** "Save this order to your account", for a guest (FR-ORD-07). */
export async function Save({ token, isBack }: Props) {
  const [t, locale, user, head] = await Promise.all([getTranslations(), getLocale(), currentUser(), headers()]);
  const ways = signInWays();
  if (user || ways.length === 0 || isInAppBrowser(head.get('user-agent'))) return null; // Google refuses to work there
  return (
    <section>
      <h2 className="display">{t('order.save.title')}</h2>
      <p role={isBack ? 'status' : undefined}>{t(isBack ? 'order.save.cancelled' : 'order.save.text')}</p>
      <div className="mt-2 grid w-full max-w-sm gap-2.5">
        {ways.map((way) => (
          <SignInWith
            key={way}
            kind="quiet"
            way={way}
            next={`/orders/${token}`}
            locale={locale}
            problem={t('errors.UNKNOWN')}
          >
            {t(`home.welcome.${way}`)}
          </SignInWith>
        ))}
      </div>
    </section>
  );
}
