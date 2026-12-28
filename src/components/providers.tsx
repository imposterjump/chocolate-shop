'use client';

import { DirectionProvider } from '@base-ui/react/direction-provider';
import { ThemeProvider, useTheme } from 'next-themes';
import { type ReactNode, useEffect } from 'react';
import { BARS } from '@/lib/ground/colours';
import { startMovement } from '@/lib/movement';

type Props = { children: ReactNode; dir: 'ltr' | 'rtl'; nonce?: string };

export function Providers({ children, dir, nonce }: Props) {
  // For an unknown address or an error the server sends an empty page, the browser builds it, and no script of it runs
  useEffect(() => startMovement(false), []);
  return (
    <ThemeProvider attribute="data-theme" nonce={nonce} disableTransitionOnChange>
      <BrowserColour />
      <DirectionProvider direction={dir}>{children}</DirectionProvider>
    </ThemeProvider>
  );
}

/** The bars of the browser take the colour of the mode the visitor chose. The layout sets it for the mode of the device. */
function BrowserColour() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      meta.content = BARS[resolvedTheme === 'dark' ? 'dark' : 'light'];
    }
  }, [resolvedTheme]);
  return null;
}
