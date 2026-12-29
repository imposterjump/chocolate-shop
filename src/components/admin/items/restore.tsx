'use client';

import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { TextLink } from '@/components/ui/link-button';
import { toast } from '@/components/ui/toast';
import { useRouter } from '@/i18n/navigation';
import { answerOf } from '@/lib/result';
import { restoreItem } from '@/server/actions/admin/items';

/** It comes back hidden, so its page opens at once: there it is made visible. */
export function Restore({ id }: { id: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [isBusy, start] = useTransition();
  const restore = async () => {
    const answer = await answerOf(restoreItem({ id }));
    if (answer.ok) router.push(`/admin/items/${id}`);
    else toast(t(`errors.${answer.error.code}`));
  };
  return <TextLink onClick={() => !isBusy && start(restore)}>{t('admin.items.restore')}</TextLink>;
}
