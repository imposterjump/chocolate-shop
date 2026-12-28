import { useTranslations } from 'next-intl';
import type { ItemNote } from '@/lib/types';

const TEXT = { SOLD_OUT: 'soldOut', NEW: 'new', MOST_ORDERED: 'mostOrdered' } as const;

export function Note({ note }: { note: ItemNote }) {
  const t = useTranslations('common.note');
  if (note.code === 'LEFT') return <span className="text-warn">{t('left', { count: note.count })}</span>;
  return <span>{t(TEXT[note.code])}</span>;
}
