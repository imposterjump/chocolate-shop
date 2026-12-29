'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef } from 'react';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import { focusOn } from '@/components/ui/focus-on-change';
import { clearToast } from '@/components/ui/toast';
import type { Failure } from '@/lib/result';
import { LeaveGuard } from './leave-guard';
import { Refused } from './refused';

type Props = {
  /** How many things are not saved. With 0 there is no bar */
  count: number;
  onDiscard: () => void;
  isBusy?: boolean;
  /** Why the last try was refused. Everything typed is still there */
  refusal?: Failure;
  /** Beside the number, for example "Photo removed. Undo" */
  children?: ReactNode;
};

/** The last child of the form that it saves. One per page. */
export function SaveBar({ count, onDiscard, isBusy, refusal, children }: Props) {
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
          {refusal && <Refused {...refusal} />}
        </p>
        <Button kind="quiet" onClick={onDiscard}>
          {t('common.do.discard')}
        </Button>
        <Button type="submit" busy={isBusy} onClick={clearToast}>
          {refusal?.code === 'CHANGED_MEANWHILE' ? t('admin.save.anyway') : t('common.do.save')}
        </Button>
      </Bar>
    </>
  );
}
