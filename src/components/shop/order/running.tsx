import { getTranslations } from 'next-intl/server';
import { LinkButton } from '@/components/ui/link-button';
import { wordFor } from '@/lib/status';
import type { FullOrder } from '@/server/queries/orders';
import { newsOf } from '@/server/rules/news';
import { newsWords } from './news-words';

/** On the landing page: how the order stands that comes next, in front of the boxes that take turns (FR-HOM-01). */
export async function Running({ order }: { order: FullOrder }) {
  const now = new Date();
  const news = newsOf(order, now);
  const [t, words] = await Promise.all([
    getTranslations(),
    newsWords(order, news === 'thanks' ? 'arrives' : news, now), // they were thanked on the page of the order
  ]);
  return (
    <div className="slab slab-side">
      <p>{t('order.number', { number: order.number })}</p>
      <h2 className="display wrap-anywhere mt-1.5 [--fs:2.1rem] md:[--fs:clamp(2.2rem,1.4rem+1.7vw,3.1rem)]">
        {t(`order.status.${wordFor(order.status, order.branchId !== null)}`)}
      </h2>
      {words && <p className="mt-2 max-w-[36ch] md:mt-3.5">{words}</p>}
      <div className="mt-5 grid md:mt-7">
        <LinkButton href={`/orders/${order.token}`}>{t('home.running.see')}</LinkButton>
      </div>
    </div>
  );
}
