import { getTranslations } from 'next-intl/server';
import type { CSSProperties } from 'react';
import { Link } from '@/i18n/navigation';
import { showCount } from '@/lib/digits';
import { placedIn } from '@/lib/order-desk';
import type { getFigures, Period } from '@/server/queries/reports';

type Props = { figures: Awaited<ReturnType<typeof getFigures>>; period: Period };

/** From the last step back to the first. Mostly nothing waits for its payment: half an hour later it is paid or gone. */
const PIECES = [
  { status: 'DELIVERED', tab: 'done', word: 'status.DELIVERED' },
  { status: 'OUT_FOR_DELIVERY', tab: 'out', word: 'orders.out' },
  { status: 'PREPARING', tab: 'preparing', word: 'status.PREPARING' },
  { status: 'NEW', tab: 'new', word: 'status.NEW' },
  { status: 'AWAITING_PAYMENT', tab: 'waiting', word: 'status.AWAITING_PAYMENT' },
  { status: 'CANCELLED', tab: 'cancelled', word: 'status.CANCELLED' },
] as const;

/**
 * The orders of this time as one bar, broken into pieces, and below it each piece with its number, which leads to those orders
 * (FR-ADB-05). The pieces themselves are too small for a finger.
 */
export async function Statuses({ figures, period }: Props) {
  const t = await getTranslations('admin');
  const pieces = PIECES.map((piece) => ({ ...piece, count: figures.inStatus(piece.status) }));
  return (
    <section className="by-status">
      <h2>{t('dash.byStatus')}</h2>
      <div key={period} className="pieces">
        {pieces.map(
          ({ status, count }) =>
            count > 0 && (
              <i key={status} className="piece-of" data-status={status} style={{ '--many': count } as CSSProperties} />
            ),
        )}
      </div>
      <ul className="card-rows">
        {pieces.map(
          ({ status, tab, word, count }) =>
            (tab !== 'waiting' || count > 0) && (
              <li key={status} className="status">
                <i className="piece-of" data-status={status} />
                {count > 0 ? (
                  <Link href={placedIn(period, { tab })} className="covers">
                    {t(word)}
                  </Link>
                ) : (
                  t(word)
                )}
                <b>{showCount(count)}</b>
              </li>
            ),
        )}
      </ul>
    </section>
  );
}
