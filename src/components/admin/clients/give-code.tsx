'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { answerOf, type ErrorCode } from '@/lib/result';
import { giveCode } from '@/server/actions/admin/codes';

type Props = { clientId: string; codes: { id: string; text: string }[]; children?: React.ReactNode };

/** "Give a code": it stands in their account at once (FR-ACL-03). */
export function GiveCode({ clientId, codes, children }: Props) {
  const t = useTranslations();
  const [chosen, setChosen] = useState('');
  const [isGiving, setIsGiving] = useState(false); // no transition: it would hold back "no answer" while the network is silent
  const [error, setError] = useState<`errors.${ErrorCode}` | 'admin.clients.missing'>();
  const codeId = codes.some(({ id }) => id === chosen) ? chosen : ''; // what was given is no choice any more
  const give = async () => {
    if (isGiving) return;
    if (!codeId) return setError('admin.clients.missing');
    setIsGiving(true);
    setError(undefined);
    const answer = await answerOf(giveCode({ clientId, codeId }));
    setIsGiving(false);
    if (!answer.ok) setError(`errors.${answer.error.code}`);
  };
  return (
    <div className="mt-5 grid max-w-105 gap-2.5">
      <Select
        label={t('admin.clients.give')}
        value={codeId}
        options={[['', t('admin.clients.choose')], ...codes.map(({ id, text }) => [id, text] as const)]}
        onChange={setChosen}
      />
      {children}
      <p role="alert" className="font-medium text-danger empty:hidden">
        {error && t(error)}
      </p>
      <Button kind="quiet" busy={isGiving} onClick={give}>
        {t('admin.clients.give')}
      </Button>
    </div>
  );
}
