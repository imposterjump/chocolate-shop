'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useTransition } from 'react';
import { Button } from './button';
import { Empty } from './empty';
import { focusOn } from './focus-on-change';

type Props = { error: unknown; retry: () => void; text?: string };

/** The page could not be shown. The reference stands in the log beside what really happened. */
export function Crash({ error, retry, text }: Props) {
  const t = useTranslations('common');
  const [isTrying, startTrying] = useTransition();
  const code = digestOf(error);

  // The title gets the focus: at once, because the page one was on is gone, and after a try, because the button is
  const hasTried = useRef(false);
  useEffect(() => {
    focusOn('');
    return () => void (hasTried.current && focusOn(''));
  }, []);
  const tryAgain = () => {
    hasTried.current = true;
    startTrying(retry);
  };

  return (
    <div className="page w-full">
      <title>{t('crash.title')}</title>
      <Empty isPage title={t('crash.title')} text={text ?? t('crash.text')}>
        <Button busy={isTrying} onClick={tryAgain}>
          {t('do.tryAgain')}
        </Button>
        {code && <small className="text-muted text-sm">{t('crash.reference', { code })}</small>}
      </Empty>
    </div>
  );
}

/** Next.js gives every error of the server a number and hides everything else about it. */
export const digestOf = (error: unknown) => (error as { digest?: string } | null)?.digest;
