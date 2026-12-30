'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import { focusOn } from '@/components/ui/focus-on-change';
import { clearToast, toast } from '@/components/ui/toast';
import type { Failure } from '@/lib/result';
import { LeaveGuard } from './leave-guard';
import { Refused } from './refused';

type Props = {
  /** How many things are not saved. With 0 there is no bar */
  count: number;
  /** Something new: "Save" stands there from the beginning, and leads to what is missing */
  isNew?: boolean;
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
 * The bar comes and goes when no finger has touched the page for half a second. Coming up over a "+" that somebody presses
 * again and again, "Save" would get the next tap, and when it leaves, what lies below it would.
 */
function useRested(wanted: boolean) {
  const [isUp, setIsUp] = useState(wanted);
  useEffect(() => {
    if (wanted === isUp) return;
    const wait = () => setTimeout(setIsUp, 500, wanted);
    let clock = wait();
    const again = () => {
      clearTimeout(clock);
      clock = wait();
    };
    document.addEventListener('pointerdown', again);
    return () => {
      clearTimeout(clock);
      document.removeEventListener('pointerdown', again);
    };
  }, [wanted, isUp]);
  return isUp;
}

/**
 * The last child of the form that it saves. One per page. While there is nothing to save nothing is seen of it, only its
 * room at the end of the page stays.
 */
export function SaveBar({ count, isNew = false, onDiscard, onLeave, backSays, isBusy, refusal, children }: Props) {
  const t = useTranslations();
  const hasChanges = count > 0;
  const isNeeded = hasChanges || isNew;
  const isUp = useRested(isNeeded);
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

  return (
    <>
      {hasChanges && <LeaveGuard onLeave={leave} />}
      <Bar isAway={!isUp}>
        {isNeeded && (
          <>
            <p>
              {hasChanges && <b>{t('admin.save.count', { count })}</b>}
              {children}
              {refusal && <Refused {...refusal} />}
            </p>
            <div>
              {hasChanges && (
                <Button kind="quiet" onClick={discard}>
                  {t('common.do.discard')}
                </Button>
              )}
              <Button type="submit" busy={isBusy} onClick={clearToast}>
                {refusal?.code === 'CHANGED_MEANWHILE' ? t('admin.save.anyway') : t('common.do.save')}
              </Button>
            </div>
          </>
        )}
      </Bar>
    </>
  );
}
