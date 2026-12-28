'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextLink } from '@/components/ui/link-button';

/** The first two buttons work for three seconds after a press. */
export function Buttons({ main, long }: { main: string; long: string }) {
  const [busy, setBusy] = useState(false);
  const [presses, setPresses] = useState(0);
  const press = () => {
    setPresses((n) => n + 1);
    setBusy(true);
    setTimeout(() => setBusy(false), 3000);
  };
  return (
    <>
      <Button busy={busy} onClick={press}>
        {main}
      </Button>
      <Button kind="quiet" busy={busy} onClick={press}>
        {main}
      </Button>
      <output>{presses}</output>
      <div className="max-w-60">
        <Button>{long}</Button>
      </div>
      <TextLink onClick={() => setPresses(0)}>{main}</TextLink>
    </>
  );
}
