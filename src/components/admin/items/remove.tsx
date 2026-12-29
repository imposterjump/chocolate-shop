'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { TextLink } from '@/components/ui/link-button';
import { toast } from '@/components/ui/toast';
import { useRouter } from '@/i18n/navigation';
import { answerOf, type Result } from '@/lib/result';
import { removeItem, restoreItem } from '@/server/actions/admin/items';
import type { ItemToEdit } from '@/server/queries/items';

/** Asks first, then leads back to the list, where it can be undone. */
export function Remove({ item }: { item: ItemToEdit }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [asks, setAsks] = useState(false);
  const [isBusy, start] = useTransition();
  const { id, isVisible, stagePosition } = item;
  const name = (locale === 'ar' ? item.nameAr : item.nameEn) || t('admin.edit.new');

  const isDone = async (action: Promise<Result>) => {
    const answer = await answerOf(action);
    if (!answer.ok) toast(t(`errors.${answer.error.code}`));
    return answer.ok;
  };
  const remove = async () => {
    if (!(await isDone(removeItem({ id })))) return setAsks(false);
    router.push('/admin/items');
    toast(t('admin.edit.gone', { name }), () => void isDone(restoreItem({ id, isVisible, stagePosition })));
  };

  return (
    <p className="text-danger">
      <TextLink onClick={() => setAsks(true)}>{t('admin.edit.remove')}</TextLink>
      {asks && (
        <Dialog
          title={t('admin.edit.removeTitle', { name })}
          text={t('admin.edit.removeText')}
          onClose={() => setAsks(false)}
        >
          <Button onClick={() => setAsks(false)}>{t('admin.edit.keep')}</Button>
          <Button kind="quiet" busy={isBusy} onClick={() => start(remove)}>
            {t('common.do.remove')}
          </Button>
        </Dialog>
      )}
    </p>
  );
}
