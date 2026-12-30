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
    <ThemeProvider
      attribute="data-theme"
      defaultTheme="light"
      enableSystem={false}
      nonce={nonce}
      disableTransitionOnChange
    >
      <BrowserColour />
      <DirectionProvider direction={dir}>{children}</DirectionProvider>
    </ThemeProvider>
  );
}

/** The bars of the browser take the colour of the mode the visitor chose. The layout knows only the light one. */
function BrowserColour() {
  const { theme } = useTheme();
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = BARS[theme === 'dark' ? 'dark' : 'light'];
  }, [theme]);
  return null;
}
