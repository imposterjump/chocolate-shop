import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef } from 'react';
import { Price } from '@/components/ui/price';
import { Thumb } from '@/components/ui/thumb';
import type { QuoteLine } from '@/lib/types';
import { LineProblem } from '../cart/problem';
import type { useLines } from '../cart/use-lines';

/** The rows of the cart that the shop knows, with what is wrong with them. */
export const packed = ({ rows }: Pick<ReturnType<typeof useLines>, 'rows'>) =>
  rows.flatMap(({ line, known, isRemoved, ...rest }) =>
    known && !isRemoved ? [{ line, known: { ...known, quantity: line.quantity }, ...rest }] : [],
  );

type PackedProps = { cart: ReturnType<typeof useLines>; onSettle: () => void; tabIndex?: number };

/** All lines, to be read once more. What cannot be ordered as it is gets settled right here. */
export function Packed({ cart, onSettle, tabIndex = -1 }: PackedProps) {
  const list = useRef<HTMLUListElement>(null);
  const lines = packed(cart);
  const isBlocked = lines.some((line) => line.isBlocked);
  useEffect(() => {
    const fold = list.current?.closest('details');
    if (isBlocked && fold) fold.open = true;
  }, [isBlocked]);
  /** What was pressed is gone afterwards, so the focus stays with its line, or with the others */
  const settled = (id?: string) => {
    onSettle();
    const line = id && list.current?.querySelector<HTMLElement>(`[data-line="${id}"]`);
    (line || list.current)?.focus({ preventScroll: true });
  };
  return (
    <ul ref={list} tabIndex={tabIndex} className="packed">
      {lines.map(({ line, known, problem, isBlocked }) => (
        <LookLine key={line.id} line={known} isWrong={isBlocked}>
          {problem && (
            <LineProblem
              problem={problem}
              line={known}
              onSettle={(quantity) => {
                cart.set(line.id, quantity);
                settled(line.id);
              }}
              onRemove={() => {
                cart.remove(line);
                settled();
              }}
              onWithout={(extraId) => {
                cart.leaveOut(line, extraId);
                settled(line.id);
              }}
            />
          )}
        </LookLine>
      ))}
    </ul>
  );
}

/** One line as it will be packed: every word that was typed (FR-CHK-14). */
function LookLine({ line, isWrong, children }: { line: QuoteLine; isWrong?: boolean; children?: ReactNode }) {
  const t = useTranslations('checkout');
  const locale = useLocale();
  const { quantity, name, inscription, extras, extraNames, unitFils, left } = line;
  return (
    <li data-line={line.id} data-wrong={isWrong || undefined} tabIndex={-1} className="line">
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
      {children}
    </li>
  );
}
