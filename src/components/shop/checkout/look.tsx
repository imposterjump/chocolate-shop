import { useLocale } from 'next-intl';
import { type ReactNode, useEffect, useRef } from 'react';
import { Thumb } from '@/components/ui/thumb';
import type { QuoteLine } from '@/lib/types';
import { LineProblem } from '../cart/problem';
import type { useLines } from '../cart/use-lines';
import { PackedLine } from '../packed-line';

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

/** One line as it will be packed. */
function LookLine({ line, isWrong, children }: { line: QuoteLine; isWrong?: boolean; children?: ReactNode }) {
  const locale = useLocale();
  const { quantity, unitFils, extras } = line;
  const contents = {
    quantity,
    name: line.name[locale],
    fils: line.left > 0 ? quantity * unitFils : null,
    inscription: line.inscription,
    extras: line.extraNames.map(({ extraId, name }) => ({
      name: name[locale],
      text: extras.find((extra) => extra.extraId === extraId)?.text,
    })),
  };
  return (
    <li data-line={line.id} data-wrong={isWrong || undefined} tabIndex={-1} className="line">
      <Thumb photo={line.photo ?? undefined} />
      <PackedLine line={contents}>{children}</PackedLine>
    </li>
  );
}
