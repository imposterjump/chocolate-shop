'use client';

import { Dialog as Base } from '@base-ui/react/dialog';
import type { ReactNode } from 'react';

type Props = { title: string; text: string; onClose: () => void; children: ReactNode };

/**
 * Open as long as it is rendered. Put the harmless button first: the first one gets the focus.
 * It weighs 20 KB: the shop loads it when it is needed (see menu-button.tsx), the admin imports it directly, so that it
 * opens without a connection too.
 */
export function Dialog({ title, text, onClose, children }: Props) {
  return (
    <Base.Root open onOpenChange={(open) => !open && onClose()}>
      <Base.Portal>
        <Base.Backdrop className="dialog-dim" />
        <Base.Popup className="dialog">
          <Base.Title className="display [--fs:1.6rem]">{title}</Base.Title>
          <Base.Description className="mt-2">{text}</Base.Description>
          <div className="mt-6 grid gap-2.5 sm:grid-cols-2">{children}</div>
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  );
}
