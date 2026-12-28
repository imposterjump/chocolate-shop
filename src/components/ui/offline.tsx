'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

/** One line at the top while there is no connection. */
export function Offline() {
  const t = useTranslations('common');
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const look = () => {
      clearTimeout(timer);
      if (navigator.onLine) setOffline(false);
      else timer = window.setTimeout(() => setOffline(true), 1000); // shorter than that nobody has to know
    };
    look();
    addEventListener('online', look);
    addEventListener('offline', look);
    return () => {
      clearTimeout(timer);
      removeEventListener('online', look);
      removeEventListener('offline', look);
    };
  }, []);

  return <div role="status">{offline && <p className="offline">{t('offline')}</p>}</div>;
}
