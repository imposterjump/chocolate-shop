'use client';

import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import { isStill, onMovement, setStill } from '@/lib/movement';
import { Switch } from './switch';

/** Whether the liquid and the boxes stand still. */
const useStill = () => useSyncExternalStore(onMovement, isStill, () => false);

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

/** The same as a row with a switch, for the menu of a phone. */
export function MovementRow() {
  const t = useTranslations('common.prefs');
  const still = useStill();
  return <Switch label={t('movement')} checked={!still} onChange={() => setStill(!still)} />;
}
