import { useLocale, useTranslations } from 'next-intl';
import { contentsOf } from '@/lib/contents';
import type { TeamOrder } from '@/server/queries/order-desk';

/** What to make. Every word that goes on the chocolate or the card is large and can be copied letter by letter. */
export function ToMake({ order }: { order: TeamOrder }) {
  const t = useTranslations('admin.one');
  const locale = useLocale();
  const words = (label: string, text: string) => (
    <div className="mt-2.5">
      <p className="text-muted text-sm">{label}</p>
      <p dir="auto" className="large whitespace-pre-wrap">
        {text}
      </p>
    </div>
  );
  return (
    <ul className="grid gap-5">
      {order.items.map((item) => {
        const { quantity, name, inscription, extras } = contentsOf(item, locale);
        return (
          <li key={item.id}>
            <b>{`${quantity} × ${name}`}</b>
            {inscription && words(t('plaque'), inscription)}
            {extras.map(({ name, text }, n) => {
              const { id, extra } = item.extras[n] ?? {};
              return (
                <div key={id} className="mt-2.5">
                  <p>{name}</p>
                  {text
                    ? words(t('card'), text)
                    : extra?.promptEn && <p className="text-muted text-sm">{t('blankCard')}</p>}
                </div>
              );
            })}
          </li>
        );
      })}
    </ul>
  );
}
