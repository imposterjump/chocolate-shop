'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { play, rememberSound, wantsSound } from '@/lib/tone';

/** "Sound for new orders", for this device. It sounds at once, so that one knows it. */
export function Sound() {
  const t = useTranslations('admin.me');
  const [isOn, setIsOn] = useState(false);
  useEffect(() => setIsOn(wantsSound()), []);
  const change = (isOn: boolean) => {
    setIsOn(isOn);
    rememberSound(isOn);
    if (isOn) void play();
  };
  return <Switch label={t('sound')} checked={isOn} onChange={({ target }) => change(target.checked)} />;
}
