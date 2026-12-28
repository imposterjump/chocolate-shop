'use client';

import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import { isStill, onMovement, setStill } from '@/lib/movement';

/** Stops the liquid and the boxes, or lets them go on. Remembered on this device. */
export function MovementSwitch() {
  const t = useTranslations('common.prefs');
  const still = useSyncExternalStore(onMovement, isStill, () => false);
  return (
    <button type="button" onClick={() => setStill(!still)}>
      {still ? t('start') : t('stop')}
    </button>
  );
}
