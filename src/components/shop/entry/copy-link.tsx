'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';

/** Without https a browser does not let us copy. Then the address stands there, selected. */
export function CopyLink({ address, texts }: { address: string; texts: { copy: string; copied: string } }) {
  const [state, setState] = useState<'copied' | 'shown'>();
  const copy = () =>
    navigator.clipboard
      ? navigator.clipboard.writeText(address).then(
          () => setState('copied'),
          () => setState('shown'),
        )
      : setState('shown');
  return (
    <>
      <Button kind="quiet" onClick={copy}>
        <span aria-live="polite">{state === 'copied' ? texts.copied : texts.copy}</span>
      </Button>
      {state === 'shown' && (
        <input
          readOnly
          // biome-ignore lint/a11y/noAutofocus: it appears because somebody asked for it, and is there to be copied
          autoFocus
          onFocus={(event) => event.target.select()}
          value={address}
          aria-label={texts.copy}
          dir="ltr"
          className="input"
        />
      )}
    </>
  );
}
