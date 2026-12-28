'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef } from 'react';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import { focusOn } from '@/components/ui/focus-on-change';
import { LeaveGuard } from './leave-guard';

type Props = {
  /** How many things are not saved. With 0 there is no bar */
  count: number;
  onDiscard: () => void;
  /** Beside the number, for example "Photo removed. Undo" */
  children?: ReactNode;
};

/** The last child of the form that it saves. One per page. */
export function SaveBar({ count, onDiscard, children }: Props) {
  const t = useTranslations();
  // Undo, Discard and Save take away the button that was pressed, and the focus with it: the title gets it
  const before = useRef(count);
  useEffect(() => {
    if (count < before.current && document.activeElement === document.body) focusOn('');
    before.current = count;
  }, [count]);

  if (count === 0) return null;
  return (
    <>
      <LeaveGuard />
      <Bar>
        <p>
          <b>{t('admin.save.count', { count })}</b>
          {children}
        </p>
        <Button kind="quiet" onClick={onDiscard}>
          {t('common.do.discard')}
        </Button>
        <Button type="submit">{t('common.do.save')}</Button>
      </Bar>
    </>
  );
}
