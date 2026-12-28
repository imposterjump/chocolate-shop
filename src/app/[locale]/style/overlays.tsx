// biome-ignore-all lint/style/noJsxLiterals: style page, a tool for the team that is never online
'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Toasts, toast } from '@/components/ui/toast';

const Dialog = dynamic(() => import('@/components/ui/dialog').then((file) => file.Dialog));

export function Overlays({ arabic }: { arabic: boolean }) {
  const say = (en: string, ar: string) => (arabic ? ar : en);
  const [asking, setAsking] = useState(false);
  const close = () => setAsking(false);
  return (
    <>
      <Button kind="quiet" onClick={() => setAsking(true)}>
        {say('Cancel order', 'إلغاء الطلب')}
      </Button>
      <Button kind="quiet" onClick={() => toast(say('Saved', 'تم الحفظ'))}>
        {say('Save', 'حفظ')}
      </Button>
      <Button
        kind="quiet"
        onClick={() =>
          toast(say('Order 1048 is on its way', 'الطلب 1048 في الطريق'), () => toast(say('Undone', 'تم التراجع')))
        }
      >
        {say('On its way', 'في الطريق')}
      </Button>
      {asking && (
        <Dialog
          title={say('Cancel this order?', 'إلغاء هذا الطلب؟')}
          text={say(
            'Omar receives an email about it. This cannot be undone.',
            'ستصل رسالة إلى عمر. لا يمكن التراجع عن ذلك.',
          )}
          onClose={close}
        >
          <Button kind="quiet" onClick={close}>
            {say('Keep it', 'الإبقاء عليه')}
          </Button>
          <Button onClick={close}>{say('Cancel order', 'إلغاء الطلب')}</Button>
        </Dialog>
      )}
      <Toasts />
    </>
  );
}
