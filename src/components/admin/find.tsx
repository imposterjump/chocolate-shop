'use client';

import Form from 'next/form';
import { useLocale, useTranslations } from 'next-intl';

/** The search of a list. What was looked for stands in the address, so that "Back" and a reload keep it. */
export function Find({ path, q }: { path: string; q: string }) {
  const t = useTranslations('admin');
  return (
    <Form action={`/${useLocale()}${path}`} role="search" className="w-full min-[900px]:w-65">
      {/* key: an empty search shows an empty field again */}
      <input
        key={q}
        type="search"
        name="q"
        defaultValue={q}
        maxLength={100}
        placeholder={t('search')}
        aria-label={t('search')}
        autoComplete="off"
        enterKeyHint="search"
        className="input"
      />
    </Form>
  );
}
