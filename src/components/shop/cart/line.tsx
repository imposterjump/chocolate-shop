import { useLocale, useTranslations } from 'next-intl';
import { TextLink } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { Quantity } from '@/components/ui/quantity';
import { Skeleton } from '@/components/ui/skeleton';
import { Thumb } from '@/components/ui/thumb';
import { Link } from '@/i18n/navigation';
import { MAX_QUANTITY } from '@/lib/limits';
import type { CartLine, Problem, QuoteLine, Text } from '@/lib/types';
import { listWords, quoted } from '@/lib/words';
import { LineProblem } from './problem';

/** The exact place of a line whose name is still on its way. */
export const LineShape = () => (
  <li className="line">
    <Skeleton className="col-start-1! row-span-2 size-14" />
    <Skeleton className="h-4 w-2/3" />
  </li>
);

type RemovedProps = { id: string; name: Text; height: number; onUndo: () => void };

/** It keeps its height, so nothing moves under the thumb that has just pressed. */
export function RemovedLine({ id, name, height, onUndo }: RemovedProps) {
  const t = useTranslations();
  return (
    <li id={id} className="removed" style={{ minHeight: height }}>
      <span role="status">{t('cart.removed', { name: name[useLocale()] })}</span>
      <TextLink onClick={onUndo}>{t('common.do.undo')}</TextLink>
    </li>
  );
}

type Props = {
  line: CartLine;
  /** What the shop says about it */
  known: QuoteLine;
  problem?: Problem;
  onQuantity: (quantity: number) => void;
  /** "Take 2" */
  onSettle: (quantity: number) => void;
  onRemove: () => void;
  onWithout: (extraId: string) => void;
};

/** One line of the cart: it leads to where it can be changed. A gift says so, its words are easily overlooked. */
export function Line({ line, known, problem, onQuantity, onSettle, onRemove, onWithout }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const name = known.name[locale];
  const href = `/shop/${known.slug}?line=${line.id}`;
  const most = Math.min(MAX_QUANTITY, known.left);
  const isFull = line.quantity === most;
  // With every word that was typed: whoever orders an old gift again reads here what would be written on the card
  const extras = known.extraNames.flatMap(({ extraId, name }) => {
    const chosen = line.extras.find((extra) => extra.extraId === extraId);
    return chosen ? [{ name: name[locale], text: chosen.text }] : [];
  });
  const details = [
    ...(known.inscription ? [quoted(known.inscription, locale)] : []),
    ...extras.flatMap(({ name, text }) => (text ? [`${name} ${quoted(text, locale)}`] : [])),
    ...extras.flatMap(({ name, text }) => (text ? [] : [name])),
  ];

  return (
    <li id={line.id} tabIndex={-1} className="line">
      <Thumb photo={known.photo ?? undefined} />
      <Link href={href} aria-label={t('cart.changeLine', { name })}>
        {name}
      </Link>
      {/* What is sold out is not in the total either */}
      <span className="price">{known.left > 0 && <Price fils={line.quantity * known.unitFils} />}</span>
      <p className={extras.some(({ text }) => text) ? 'line-clamp-3' : 'line-clamp-2'}>{listWords(details, locale)}</p>
      {details.length > 0 && (
        <div>
          <TextLink href={href}>{t('common.do.change')}</TextLink>
        </div>
      )}
      <Quantity value={line.quantity} min={0} max={most} onChange={(n) => (n > 0 ? onQuantity(n) : onRemove())} />
      {problem && (
        <LineProblem problem={problem} line={known} onSettle={onSettle} onRemove={onRemove} onWithout={onWithout} />
      )}
      <p role="status" className={isFull ? 'problem' : 'sr-only'}>
        {isFull && (most === MAX_QUANTITY ? t('cart.limit') : t('cart.problem.left', { count: most }))}
      </p>
    </li>
  );
}
