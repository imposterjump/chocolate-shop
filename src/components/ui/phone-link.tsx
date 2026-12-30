import type { ReactNode } from 'react';
import { showPhone } from '@/lib/phone';

type Props = {
  phone: string;
  /** Words to press instead. Behind them wide screens show the number, because nobody can press a call there */
  children?: ReactNode;
};

/** Calls the number. Always written from left to right, also inside an Arabic sentence. */
export function PhoneLink({ phone, children }: Props) {
  return (
    <a href={`tel:${phone}`} className="text-link">
      {children}
      <bdi dir="ltr" className={children ? 'ms-1 max-md:hidden' : undefined}>
        {showPhone(phone)}
      </bdi>
    </a>
  );
}
