'use client';

import type { ComponentProps } from 'react';
import { Crash } from '@/components/ui/crash';

/** For everything outside the shop, and when the frame of the shop itself breaks. */
export default function ErrorPage(props: ComponentProps<typeof Crash>) {
  return (
    <main>
      <Crash {...props} />
    </main>
  );
}
