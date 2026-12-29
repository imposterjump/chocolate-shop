import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Price } from '@/components/ui/price';

export type Contents = {
  quantity: number;
  name: string;
  /** Null: it cannot be bought any more */
  fils: number | null;
  inscription?: string | null;
  extras: { name: string; text?: string | null }[];
};

/** What is in a box and what is written, every word of it (FR-CHK-14). */
export function PackedLine({ line, children }: { line: Contents; children?: ReactNode }) {
  const t = useTranslations('checkout');
  const { quantity, name, fils, inscription, extras } = line;
  return (
    <>
      <b>{`${quantity} × ${name}`}</b>
      <span className="price">{fils !== null && <Price fils={fils} />}</span>
      <div>
        {extras.map(({ name }, n) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the same extra may be there twice, and nothing moves
          <p key={n}>{name}</p>
        ))}
        {inscription && <p>{t('onPlaque', { text: inscription })}</p>}
        {extras.map(
          ({ text }, n) =>
            // biome-ignore lint/suspicious/noArrayIndexKey: as above
            text && <p key={n}>{t('onCard', { text })}</p>,
        )}
      </div>
      {children}
    </>
  );
}
