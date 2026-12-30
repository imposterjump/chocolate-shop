import { getLocale, getTranslations } from 'next-intl/server';
import { LinkButton } from '@/components/ui/link-button';
import { Photo } from '@/components/ui/photo';
import { contentsOf } from '@/lib/contents';
import type { PhotoInfo } from '@/lib/photo';
import { wordFor } from '@/lib/status';
import type { FullOrder } from '@/server/queries/orders';
import { newsOf } from '@/server/rules/news';
import { newsWords } from './news-words';

type Props = { order: FullOrder; photos: Record<string, PhotoInfo> };

/** An order that is not over yet, with its first chocolate on its ground. */
export async function OnTheWay({ order, photos }: Props) {
  const now = new Date();
  const news = newsOf(order, now);
  const [t, locale, words] = await Promise.all([
    getTranslations(),
    getLocale(),
    newsWords(order, news === 'thanks' ? 'arrives' : news, now), // they were thanked on its own page
  ]);
  const [first] = order.items;
  const photo = photos[first?.imageKey ?? ''];
  return (
    <article className="current">
      <span className="thumb ground-gradient" data-g={first?.product?.ground ?? 'PLAIN'}>
        {first && photo && <Photo photo={photo} alt={contentsOf(first, locale).name} sizes="240px" first />}
      </span>
      <div>
        <h2 className="display">{t(`order.status.${wordFor(order.status, order.branchId !== null)}`)}</h2>
        <p>{[t('order.number', { number: order.number }), words].filter(Boolean).join('. ')}</p>
        <LinkButton href={`/orders/${order.token}`} kind="quiet">
          {t('order.see')}
        </LinkButton>
      </div>
    </article>
  );
}
