import { useTranslations } from 'next-intl';
import { Icon } from '@/components/ui/icon';
import type { OrderStatus } from '@/generated/prisma/enums';
import { wordFor } from '@/lib/status';

const LOOK = {
  AWAITING_PAYMENT: { className: 'text-muted' },
  NEW: { icon: 'new', className: '' },
  PREPARING: { icon: 'preparing', className: 'text-warn' },
  OUT_FOR_DELIVERY: { icon: 'way', className: '' },
  DELIVERED: { icon: 'done', className: 'text-ok' },
  CANCELLED: { className: 'text-muted' },
} as const;

/** How an order stands, in a word and a small drawing. */
export function Status({ status, isPickup }: { status: OrderStatus; isPickup: boolean }) {
  const t = useTranslations('admin.status');
  const { className, ...look } = LOOK[status];
  return (
    <span className={`inline-flex items-center gap-2 font-medium min-[1000px]:whitespace-nowrap ${className}`}>
      {'icon' in look && (
        <Icon name={look.icon} className={look.icon === 'way' ? 'size-4 rtl:-scale-x-100' : 'size-4'} />
      )}
      {t(wordFor(status, isPickup))}
    </span>
  );
}
