import { showPhone } from '@/lib/phone';

/** Calls the number. Always written from left to right, also inside an Arabic sentence. */
export function PhoneLink({ phone }: { phone: string }) {
  return (
    <a href={`tel:${phone}`} className="text-link">
      <bdi dir="ltr">{showPhone(phone)}</bdi>
    </a>
  );
}
