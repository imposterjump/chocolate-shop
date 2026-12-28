'use client';

import { DirectionProvider } from '@base-ui/react/direction-provider';
import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';

type Props = { children: ReactNode; dir: 'ltr' | 'rtl'; nonce?: string };

export function Providers({ children, dir, nonce }: Props) {
  return (
    <ThemeProvider attribute="data-theme" nonce={nonce} disableTransitionOnChange>
      <DirectionProvider direction={dir}>{children}</DirectionProvider>
    </ThemeProvider>
  );
}
