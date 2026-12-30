'use client';

import Form from 'next/form';
import { useLocale, useTranslations } from 'next-intl';

/** The search of a list, which says what it can look for. What was looked for stands in the address, so that "Back" and a reload keep it. */
export function Find({ path, q, hint }: { path: string; q: string; hint: string }) {
  const t = useTranslations('admin');
  return (
    <Form
      action={`/${useLocale()}${path}`}
      role="search"
      className="w-full min-[900px]:w-auto min-[900px]:max-w-65 min-[900px]:flex-[1_1_11rem]"
    >
      {/* key: an empty search shows an empty field again */}
      <input
        key={q}
        type="search"
        name="q"
        defaultValue={q}
        maxLength={100}
        placeholder={hint}
        aria-label={t('search')}
        autoComplete="off"
        enterKeyHint="search"
        className="input text-ellipsis min-[900px]:px-2"
      />
    </Form>
  );
}
