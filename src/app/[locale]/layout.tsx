import type { Viewport } from 'next';
import { Amiri, Bodoni_Moda, Hanken_Grotesk, IBM_Plex_Sans_Arabic } from 'next/font/google';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import { Drawings } from '@/components/ui/drawings';
import { FocusOnChange } from '@/components/ui/focus-on-change';
import { Offline } from '@/components/ui/offline';
import { clientTexts } from '@/i18n/client-texts';
import { routing } from '@/i18n/routing';
import { env } from '@/lib/env';
import { BARS } from '@/lib/ground/colours';
import { movementScript } from '@/lib/movement';
import '../globals.css';

// Every page is built for the request: stock must be right, and the security policy needs a fresh nonce.
export const dynamic = 'force-dynamic';

export const viewport: Viewport = {
  // On an iPhone the page runs under the camera and the home line. What must stay clear of them uses --roof, --side, --safe
  viewportFit: 'cover',
  // "Not found" and errors arrive without a stylesheet: on a dark phone they would begin with a white flash
  colorScheme: 'light dark',
};

// adjustFontFallback must be off: the extra fallback font would catch Arabic letters before our Arabic font does.
const bodoni = Bodoni_Moda({
  subsets: ['latin'],
  weight: 'variable',
  axes: ['opsz'],
  variable: '--font-bodoni',
  adjustFontFallback: false,
});
const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-hanken', adjustFontFallback: false });
const amiri = Amiri({ subsets: ['arabic'], weight: '400', variable: '--font-amiri', preload: false });
const plex = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500'],
  variable: '--font-plex',
  preload: false,
});
const fonts = [bodoni, hanken, amiri, plex].map((font) => font.variable).join(' ');

type Props = { children: ReactNode; params: Promise<{ locale: string }> };

export default async function RootLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html lang={locale} dir={dir} className={fonts} suppressHydrationWarning>
      <head>
        <meta name="theme-color" media="(prefers-color-scheme: light)" content={BARS.light} />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content={BARS.dark} />
      </head>
      <body>
        <script nonce={nonce}>{movementScript(env.APP_ENV !== 'production')}</script>
        <Drawings />
        <NextIntlClientProvider messages={await clientTexts('common', 'errors')}>
          <Providers dir={dir} nonce={nonce}>
            <Offline />
            <FocusOnChange />
            {children}
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
