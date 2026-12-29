'use client';

import { type ReactNode, useEffect } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { focusOn } from '@/components/ui/focus-on-change';

export function GuestButton({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  // The slab gives way to the boxes, and the focus would be lost with it
  useEffect(() => () => void focusOn(''), []);
  return (
    <Button type="submit" busy={pending}>
      {children}
    </Button>
  );
}
