import { getLocale, getTranslations } from 'next-intl/server';
import { TextLink } from '@/components/ui/link-button';
import { contentsOf } from '@/lib/contents';
import { dubaiDay, showDay } from '@/lib/dates';
import { showPhone } from '@/lib/phone';
import type { FullOrder } from '@/server/queries/orders';
import { getSettings, getShopName } from '@/server/queries/settings';
import { payWord } from '@/server/rules/news';
import { PackedLine } from '../packed-line';
import { Amounts } from './amounts';
import { Goal } from './goal';
import { Print } from './print';

/**
 * Black on white in both modes, on paper and on the screen. The head of the table comes again on every sheet. Header and
 * footer of the shop are left out by its style.
 */
export async function Receipt({ order }: { order: FullOrder }) {
  const [t, locale, shop, { trn, phone, email }] = await Promise.all([
    getTranslations(),
    getLocale(),
    getShopName(),
    getSettings(),
  ]);
  const isInvoice = Boolean(trn) && order.vatRateBps > 0;
  const number = t('order.number', { number: order.number });
  const pays = payWord(order);
  return (
    <article className="receipt">
      <p className="mb-8 flex items-center justify-between gap-6 print:hidden">
        <TextLink href={`/orders/${order.token}`}>{number}</TextLink>
        <Print>{t('order.print')}</Print>
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">
              <div className="sides">
                <div>
                  <h1>{t(isInvoice ? 'order.receipt.invoice' : 'order.receipt.receipt')}</h1>
                  {number}
                </div>
                <div>
                  <p className="font-medium">{shop}</p>
                  <p>
                    <bdi dir="ltr">{showPhone(phone)}</bdi>
                  </p>
                  <p>
                    <bdi dir="ltr">{email}</bdi>
                  </p>
                </div>
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <div className="sides">
                <div>
                  <p>{`${t('order.receipt.date')}: ${showDay(dubaiDay(order.placedAt), locale, order.placedAt)} ${dubaiDay(order.placedAt).slice(0, 4)}`}</p>
                  {isInvoice && <p>{`${t('order.receipt.trn')}: ${trn}`}</p>}
                  {pays && <p>{t(`order.pay.${pays}`)}</p>}
                </div>
                <div>
                  <p>{t(order.branchId ? 'order.toPickup' : 'order.to')}</p>
                  <Goal order={order} />
                </div>
              </div>
            </td>
          </tr>
          {order.items.map((item) => (
            <tr key={item.id}>
              <td>
                <div className="line">
                  <PackedLine line={contentsOf(item, locale)} />
                </div>
              </td>
            </tr>
          ))}
          <tr>
            <td>
              <Amounts order={order} />
            </td>
          </tr>
        </tbody>
      </table>
    </article>
  );
}
