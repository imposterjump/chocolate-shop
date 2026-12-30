import 'server-only';
import type { OrderStatus, PaymentStatus } from '@/generated/prisma/enums';
import type { Locale } from '@/i18n/routing';
import { textsIn } from '@/i18n/texts';
import { nameIn } from '@/lib/item';
import { wordFor } from '@/lib/status';
import { listWords } from '@/lib/words';
import { db } from '../db';
import { sheet } from '../excel';
import { nextClients } from './clients';
import { listItems } from './items';
import { isSale } from './shop';

// What the owner takes along as an Excel file (FR-EXP-01). Each line is a column: its title, what it holds, where it comes from

const STEP = 1000;
/** Everything there is, the newest first, a step at a time: the memory holds only one, however long the shop is open. */
async function* inSteps<Row extends { id: string }>(read: (last?: string) => Promise<Row[]>) {
  let last: string | undefined;
  do {
    const rows: Row[] = await read(last);
    yield rows;
    last = rows.length === STEP ? rows.at(-1)?.id : undefined;
  } while (last);
}
const after = (last?: string) => (last ? { id: { lt: last } } : {});
const NEWEST = { orderBy: { id: 'desc' }, take: STEP } as const;

type Paid = { status: OrderStatus; paymentStatus: PaymentStatus; payments: { status: PaymentStatus }[] };
/** What stands under "Paid". Money that came too late leaves its order cancelled and unpaid, but it is here. */
function paidOf({ status, paymentStatus, payments }: Paid) {
  if (paymentStatus !== 'UNPAID') return paymentStatus;
  const came = (['PAID', 'REFUNDED'] as const).find((one) => payments.some(({ status }) => status === one));
  return came ?? (status === 'CANCELLED' ? null : 'UNPAID'); // "Not yet" would wait for money that never comes
}

/** The orders on one sheet, what is in them on another. Together, the total of an order with two chocolates would count twice. */
export async function exportOrders(locale: Locale) {
  const t = await textsIn(locale);
  const isRtl = locale === 'ar';
  const branch = { select: { nameEn: true, nameAr: true } };
  const placedAt = { lte: new Date() }; // what arrives while the first sheet is read is not on the second one either
  const orders = inSteps((last) =>
    db.order.findMany({
      where: { placedAt, ...after(last) },
      ...NEWEST,
      include: { branch, payments: { select: { status: true } } },
    }),
  );
  const items = inSteps((last) =>
    db.orderItem.findMany({
      where: { order: { placedAt }, ...after(last) },
      ...NEWEST,
      include: {
        order: { select: { number: true, placedAt: true, status: true, branchId: true } },
        extras: { orderBy: { id: 'asc' } },
      },
    }),
  );
  return [
    sheet(
      t('admin.nav.orders'),
      isRtl,
      [
        [t('admin.orders.order'), 'number', (o) => o.number],
        [t('admin.file.placed'), 'time', (o) => o.placedAt],
        [t('admin.orders.status'), 'text', (o) => t(`admin.status.${wordFor(o.status, o.branchId !== null)}`)],
        [t('admin.file.from'), 'time', (o) => o.dueFrom],
        [t('admin.file.until'), 'time', (o) => o.dueUntil],
        [t('admin.file.done'), 'time', (o) => o.deliveredAt],
        [t('admin.file.cancelled'), 'time', (o) => o.cancelledAt],
        [t('admin.file.way'), 'text', (o) => t(`checkout.way.${o.branchId ? 'pickup' : 'delivery'}`)],
        [t('admin.file.branch'), 'text', (o) => nameIn(locale, o.branch, '')],
        [t('checkout.who.name'), 'text', (o) => o.contactName],
        [t('checkout.who.mobile'), 'text', (o) => o.contactPhone],
        [t('checkout.who.email'), 'text', (o) => o.contactEmail],
        [t('checkout.who.otherName'), 'text', (o) => o.recipientName],
        [t('checkout.who.otherMobile'), 'text', (o) => o.recipientPhone],
        [t('checkout.where.emirate'), 'text', (o) => o.emirate && t(`common.emirate.${o.emirate}`)],
        [t('checkout.where.area'), 'text', (o) => o.area],
        [t('checkout.where.line'), 'text', (o) => o.addressLine],
        [t('checkout.where.note'), 'text', (o) => o.driverNote],
        [t('checkout.sum.subtotal'), 'money', (o) => o.subtotalFils],
        [t('checkout.sum.discount'), 'money', (o) => o.discountFils],
        [t('checkout.code.label'), 'text', (o) => o.discountCode],
        [t('admin.file.fee'), 'money', (o) => o.deliveryFeeFils],
        [t('checkout.sum.total'), 'money', (o) => o.totalFils],
        // Whoever adds this column up gets what the dashboard says
        [t('admin.dash.sales'), 'money', (o) => (isSale(o) ? o.totalFils : 0)],
        [t('admin.file.vat'), 'money', (o) => o.vatFils],
        [t('checkout.how.title'), 'text', (o) => t(`admin.file.${o.paymentMethod}`)],
        [
          t('admin.file.paid'),
          'text',
          (o) => {
            const paid = paidOf(o);
            return paid && t(`admin.file.${paid}`);
          },
        ],
      ],
      orders,
    ),
    sheet(
      t('admin.nav.items'),
      isRtl,
      [
        [t('admin.orders.order'), 'number', ({ order }) => order.number],
        [t('admin.file.placed'), 'time', ({ order }) => order.placedAt],
        [
          t('admin.orders.status'),
          'text',
          ({ order }) => t(`admin.status.${wordFor(order.status, order.branchId !== null)}`),
        ],
        [t('admin.items.name'), 'text', (item) => nameIn(locale, item, '')],
        [t('admin.clients.boxes'), 'number', (item) => item.quantity],
        [t('admin.one.plaque'), 'text', (item) => item.inscription],
        [
          t('admin.file.extras'),
          'text',
          ({ extras }) =>
            listWords(
              extras.map((one) => [nameIn(locale, one, ''), one.text].filter(Boolean).join(': ')),
              locale,
            ),
        ],
        [t('admin.items.price'), 'money', (item) => item.unitPriceFils],
        [
          t('admin.file.extrasPrice'),
          'money',
          ({ extras }) => extras.reduce((sum, { unitPriceFils }) => sum + unitPriceFils, 0),
        ],
        [t('checkout.sum.total'), 'money', (item) => item.lineTotalFils],
        [t('admin.dash.sales'), 'money', (item) => (isSale(item.order) ? item.lineTotalFils : 0)],
      ],
      items,
    ),
  ];
}

export async function exportClients(locale: Locale) {
  const t = await textsIn(locale);
  return [
    sheet(
      t('admin.nav.clients'),
      locale === 'ar',
      [
        [t('admin.clients.client'), 'text', (one) => one.name],
        [t('checkout.who.email'), 'text', (one) => one.email],
        [t('checkout.who.mobile'), 'text', (one) => one.phone],
        [t('admin.file.since'), 'time', (one) => one.createdAt],
        [t('admin.clients.orders'), 'number', (one) => one.orders],
        [t('admin.clients.spent'), 'money', (one) => one.spentFils],
        [t('admin.clients.last'), 'time', (one) => one.lastOrder],
      ],
      inSteps((last) => nextClients(STEP, last)),
    ),
  ];
}

export async function exportStock(locale: Locale) {
  const t = await textsIn(locale);
  return [
    sheet(
      t('admin.nav.stock'),
      locale === 'ar',
      [
        [t('admin.edit.nameEn'), 'text', (item) => item.nameEn],
        [t('admin.edit.nameAr'), 'text', (item) => item.nameAr],
        [t('admin.items.price'), 'money', (item) => item.priceFils],
        [t('admin.edit.oldPrice'), 'money', (item) => item.compareAtFils],
        [t('admin.items.inStock'), 'number', (item) => item.stock],
        [t('admin.edit.warnAt'), 'number', (item) => item.lowStockAt],
        [
          t('admin.edit.visible'),
          'text',
          (item) => t(`admin.file.${item.isVisible && !item.archivedAt ? 'yes' : 'no'}`),
        ],
      ],
      [listItems()],
    ),
  ];
}
