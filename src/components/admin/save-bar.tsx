'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef } from 'react';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import { focusOn } from '@/components/ui/focus-on-change';
import { clearToast, toast } from '@/components/ui/toast';
import type { Failure } from '@/lib/result';
import { LeaveGuard } from './leave-guard';
import { Refused } from './refused';

type Props = {
  /** How many things are not saved. With 0 the bar is empty */
  count: number;
  /** Answers with the way back, if there is one */
  onDiscard: () => (() => void) | undefined;
  /** "Leave" was the answer to the question */
  onLeave?: () => void;
  /** Said on the page where "Back" leads, because nobody could be asked before */
  backSays?: string;
  isBusy?: boolean;
  /** Why the last try was refused. Everything typed is still there */
  refusal?: Failure;
  /** Beside the number, for example "Photo removed. Undo" */
  children?: ReactNode;
};

/**
 * The last child of the form that it saves. One per page. Its place is kept free while there is nothing to save: coming up
 * over a switch that was just pressed, "Save" would get the second tap.
 */
export function SaveBar({ count, onDiscard, onLeave, backSays, isBusy, refusal, children }: Props) {
  const t = useTranslations();
  // Undo, Discard and Save take away the button that was pressed, and the focus with it: the title gets it
  const before = useRef(count);
  useEffect(() => {
    if (count < before.current && document.activeElement === document.body) focusOn('');
    before.current = count;
  }, [count]);

  const takeAway = useRef(() => {});
  const last = useRef('');
  useEffect(() => {
    last.current = (count > 0 && backSays) || '';
  }, [count, backSays]);
  useEffect(
    () => () => {
      takeAway.current(); // on another page there is nothing to undo
      if (last.current) toast(last.current);
    },
    [],
  );
  const leave = () => {
    last.current = ''; // was asked
    clearToast(); // what it says is about this page
    onLeave?.();
  };
  const discard = () => {
    const undo = onDiscard();
    if (undo) takeAway.current = toast(t('admin.save.discarded'), undo);
  };

  if (count === 0) return <Bar />;
  return (
    <>
      <LeaveGuard onLeave={leave} />
      <Bar>
        <p>
          <b>{t('admin.save.count', { count })}</b>
          {children}
          {refusal && <Refused {...refusal} />}
        </p>
        <div>
          <Button kind="quiet" onClick={discard}>
            {t('common.do.discard')}
          </Button>
          <Button type="submit" busy={isBusy} onClick={clearToast}>
            {refusal?.code === 'CHANGED_MEANWHILE' ? t('admin.save.anyway') : t('common.do.save')}
          </Button>
        </div>
      </Bar>
    </>
  );
}
