'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { Icon } from '@/components/ui/icon';
import { Link } from '@/i18n/navigation';

/** A list of choices that may be open, or words that would be lost */
const isInUse = (one: EventTarget | null) =>
  one instanceof HTMLSelectElement ||
  ((one instanceof HTMLInputElement || one instanceof HTMLTextAreaElement) && one.value !== '');

/** Takes the order away again where it stands beside the list. Escape does the same, unless it is needed for something else. */
export function Close({ to }: { to: string }) {
  const t = useTranslations('common.nav');
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const press = ({ key, target }: KeyboardEvent) => {
      if (key !== 'Escape' || !link.current?.offsetParent || document.querySelector('[role=dialog]')) return;
      if (!isInUse(target) && !isInUse(document.querySelector('.details textarea'))) link.current.click();
    };
    addEventListener('keydown', press, { capture: true }); // before a dialog takes itself away
    return () => removeEventListener('keydown', press, { capture: true });
  }, []);
  return (
    <Link ref={link} href={to} scroll={false} aria-label={t('close')} className="icon-link ms-auto max-xl:hidden">
      <Icon name="cross" className="size-6" />
    </Link>
  );
}
