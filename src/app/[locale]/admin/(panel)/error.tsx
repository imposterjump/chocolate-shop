'use client';

import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { Crash } from '@/components/ui/crash';

export default function PanelError(props: ComponentProps<typeof Crash>) {
  return <Crash {...props} text={useTranslations('admin')('crash')} />;
}
