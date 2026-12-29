'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { TextLink } from '@/components/ui/link-button';
import { keepDraft, readDraft } from '@/lib/checkout';

/** Puts a code into the checkout, where it is checked against what is in the cart. */
export function UseCode({ code }: { code: string }) {
  const t = useTranslations('account.codes');
  const [isThere, setIsThere] = useState(false);
  const use = () => {
    keepDraft({ ...readDraft(), code });
    setIsThere(true);
  };
  return (
    <>
      {!isThere && <TextLink onClick={use}>{t('use')}</TextLink>}
      <span role="status" className="empty:hidden">
        {isThere && t('using')}
      </span>
    </>
  );
}
