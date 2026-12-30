'use client';

import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import { isStill, onMovement, setStill } from '@/lib/movement';

/** Whether the liquid and the boxes stand still. */
export const useStill = () => useSyncExternalStore(onMovement, isStill, () => false);

/** For the footer. Remembered on this device. */
export function MovementSwitch() {
  const t = useTranslations('common.prefs');
  const still = useStill();
  return (
    <button type="button" onClick={() => setStill(!still)}>
      {still ? t('start') : t('stop')}
    </button>
  );
}
