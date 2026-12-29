import { useLocale, useTranslations } from 'next-intl';
import { Price } from '@/components/ui/price';
import { Thumb } from '@/components/ui/thumb';
import type { QuoteLine } from '@/lib/types';

/** One line as it will be packed: every word that was typed, to be read once more (FR-CHK-14). */
export function LookLine({ line }: { line: QuoteLine }) {
  const t = useTranslations('checkout');
  const locale = useLocale();
  const { quantity, name, inscription, extras, extraNames, unitFils, left } = line;
  return (
    <li className="line">
      <Thumb photo={line.photo ?? undefined} />
      <b>{`${quantity} × ${name[locale]}`}</b>
      <span className="price">{left > 0 && <Price fils={quantity * unitFils} />}</span>
      <div>
        {extraNames.map(({ extraId, name }) => (
          <p key={extraId}>{name[locale]}</p>
        ))}
        {inscription && <p>{t('onPlaque', { text: inscription })}</p>}
        {extras.map(({ extraId, text }) => text && <p key={extraId}>{t('onCard', { text })}</p>)}
      </div>
    </li>
  );
}
