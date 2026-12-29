'use client';

import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { TEXT } from '@/lib/limits';
import { answerOf, type ErrorCode } from '@/lib/result';
import { addNote } from '@/server/actions/admin/orders';

/** What the team tells itself about an order. The customer never sees it (FR-AOR-11). */
export function AddNote({ id }: { id: string }) {
  const t = useTranslations();
  const [text, setText] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<ErrorCode>();
  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (isBusy || text.trim() === '') return;
    setIsBusy(true);
    setError(undefined);
    const answer = await answerOf(addNote({ id, text }));
    setIsBusy(false);
    if (answer.ok) setText('');
    else setError(answer.error.code);
  };
  return (
    <form method="post" onSubmit={add} className="grid gap-2.5">
      <Field
        label={t('admin.one.internal')}
        lines={2}
        value={text}
        onChange={({ target }) => setText(target.value)}
        maxLength={TEXT.teamNote}
        error={error && t(`errors.${error}`)}
      />
      <span className="justify-self-start">
        <Button type="submit" kind="quiet" busy={isBusy}>
          {t('admin.one.addNote')}
        </Button>
      </span>
    </form>
  );
}
