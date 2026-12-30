import { getLocale, getTranslations } from 'next-intl/server';
import { LinkButton, TextLink } from '@/components/ui/link-button';
import { Photo } from '@/components/ui/photo';
import { contentsOf } from '@/lib/contents';
import { wordFor } from '@/lib/status';
import type { FullOrder } from '@/server/queries/orders';
import { getPhotosOf } from '@/server/queries/whole-order';
import { newsOf } from '@/server/rules/news';
import { newsWords, whenWords } from './news-words';

/** What is still to come: the next order with its first chocolate, every further one as a line (FR-ACC-01). */
export async function OnTheWay({ orders }: { orders: FullOrder[] }) {
  const now = new Date();
  const [first] = orders[0]?.items ?? [];
  const [t, locale, photos, said] = await Promise.all([
    getTranslations(),
    getLocale(),
    getPhotosOf({ items: first ? [first] : [] }),
    Promise.all(orders.map((order) => wordsOf(order, now))),
  ]);
  const [next, ...others] = orders.map(({ id, token }, n) => ({ id, href: `/orders/${token}`, ...said[n] }));
  if (!next) return null;
  const photo = photos[first?.imageKey ?? ''];
  return (
    <>
      <article className="current">
        <span className="thumb ground-gradient" data-g={first?.product?.ground ?? 'PLAIN'}>
          {first && photo && <Photo photo={photo} alt={contentsOf(first, locale).name} sizes="240px" first />}
        </span>
        <div>
          <h2 className="display">{next.title}</h2>
          <p>{next.text}</p>
          <LinkButton href={next.href} kind="quiet">
            {t('order.see')}
          </LinkButton>
        </div>
      </article>
      {others.length > 0 && (
        <ul className="past">
          {others.map(({ id, href, title, text }) => (
            <li key={id}>
              <small className="text-muted text-sm">{text}</small>
              <b>{title}</b>
              <span>
                <TextLink href={href}>{t('order.see')}</TextLink>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** When it comes is what one wants to know. How it stands is said beside its number, unless no time can be told. */
async function wordsOf(order: FullOrder, now: Date) {
  const t = await getTranslations('order');
  const news = newsOf(order, now);
  const word = wordFor(order.status, order.branchId !== null);
  const isComing = news === 'thanks' || news === 'arrives' || news === 'timeChanged';
  const [title, text] =
    isComing && word !== 'READY'
      ? [await whenWords(order, now), t(news === 'timeChanged' ? 'moved' : `status.${word}`)]
      : [t(`status.${word}`), await newsWords(order, news === 'thanks' ? 'arrives' : news, now)];
  return { title, text: [t('number', { number: order.number }), text].filter(Boolean).join(' · ') };
}
