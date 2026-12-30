'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/toast';
import { canNotify, isApplePhone, notifiesFor, rememberNotifies, thisDevice, thisEndpoint } from '@/lib/device';
import { answerOf } from '@/lib/result';
import { addDevice, removeDevice } from '@/server/actions/admin/devices';

/** "Notify this device" of every new order, also when no page of the shop is open (FR-NTF-03). */
export function Notify({ pushKey, userId }: { pushKey: string; userId: string }) {
  const t = useTranslations();
  const [isOn, setIsOn] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  useEffect(() => {
    if (notifiesFor() === userId) void thisEndpoint().then((endpoint) => setIsOn(Boolean(endpoint)));
  }, [userId]);

  const turnOn = async () => {
    if (!canNotify()) return toast(t(isApplePhone() ? 'admin.me.notifyIphone' : 'admin.me.notifyDenied'));
    const device = await thisDevice(pushKey);
    if (!device) {
      // Whoever has closed the question without an answer knows why nothing has happened
      if (Notification.permission === 'denied') toast(t('admin.me.notifyDenied'));
      if (Notification.permission === 'granted') toast(t('errors.UNKNOWN'));
      return;
    }
    const answer = await answerOf(addDevice(device));
    if (!answer.ok) return toast(t(`errors.${answer.error.code}`));
    rememberNotifies(userId);
    setIsOn(true);
  };
  const turnOff = async () => {
    const endpoint = await thisEndpoint();
    const answer = endpoint ? await answerOf(removeDevice({ endpoint })) : undefined;
    if (answer && !answer.ok) return toast(t(`errors.${answer.error.code}`));
    rememberNotifies(null);
    setIsOn(false);
  };
  const change = async () => {
    if (isBusy) return;
    setIsBusy(true);
    await (isOn ? turnOff() : turnOn());
    setIsBusy(false);
  };
  return <Switch label={t('admin.me.notify')} checked={isOn} aria-busy={isBusy || undefined} onChange={change} />;
}
