'use client';

import { type ReactNode, useEffect } from 'react';
import { Button } from '@/components/ui/button';

/** Prints at once, and again when it is pressed. */
export function Print({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.fonts.ready.then(() => print());
  }, []);
  return <PrintButton>{children}</PrintButton>;
}

export const PrintButton = ({ children }: { children: ReactNode }) => (
  <Button onClick={() => print()}>{children}</Button>
);
