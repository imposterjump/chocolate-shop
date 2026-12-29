import { useEffect, useEffectEvent, useState } from 'react';
import { removeLine, replaceLine, setQuantity } from '@/lib/cart';
import type { CartLine, Problem, Quote, QuoteLine } from '@/lib/types';
import { changeCart, readCart, useCart } from './use-cart';
import { useQuote } from './use-quote';

/** What the shop has said about a line. A new price is told until the cart is closed, even if the next answer does not */
type Known = QuoteLine & { news?: Problem };
/** Removed, but still in its place, so that it can come back */
type Removed = { line: CartLine; at: number; height: number };

const NONE: CartLine[] = [];
/** From what the browser has now: another tab may have changed it a moment ago. */
const change = (how: (lines: CartLine[]) => CartLine[]) => changeCart({ lines: how(readCart().lines) });

/** What blocks the order as long as the line is like this. */
const isOpen = (line: CartLine, problem: Problem) =>
  problem.code === 'OUT_OF_STOCK'
    ? line.quantity > problem.left
    : problem.code === 'NOT_AVAILABLE' &&
      (!problem.extraId || line.extras.some(({ extraId }) => extraId === problem.extraId));

/** The rows of the cart with all that is known about them, and what can be done with each. For cart and checkout. */
export function useLines(question: { isPickup: boolean; code?: string }) {
  const cart = useCart();
  const lines = cart?.lines ?? NONE;
  const answer = useQuote({ lines, ...question });
  const { quote, asked } = answer;
  const [known, setKnown] = useState<Record<string, Known>>({});
  const [removed, setRemoved] = useState<Removed[]>([]);

  const learn = useEffectEvent((quote: Quote) => {
    const newsOf = (id: string) => quote.problems.find(({ lineId, code }) => lineId === id && code === 'PRICE_CHANGED');
    const news = quote.lines.map((line) => [line.id, { ...line, news: newsOf(line.id) ?? known[line.id]?.news }]);
    setKnown({ ...known, ...Object.fromEntries(news) });
    // The price counts as seen now. What the shop has never heard of is no line
    change((lines) =>
      lines.flatMap((line) => {
        const told = quote.lines.find(({ id }) => id === line.id);
        if (told) return [{ ...line, seenFils: told.unitFils }];
        return asked?.some(({ id }) => id === line.id) ? [] : [line];
      }),
    );
  });
  useEffect(() => {
    if (quote) learn(quote);
  }, [quote]);

  const rows = lines.map((line) => {
    const open = quote?.problems.find((problem) => problem.lineId === line.id && isOpen(line, problem));
    const told = known[line.id];
    const isNews = told?.news?.code === 'PRICE_CHANGED' && told.news.nowFils === told.unitFils;
    return { line, known: told, isBlocked: open !== undefined, problem: open ?? (isNews ? told.news : undefined) };
  });
  const all = removed
    .toSorted((a, b) => a.at - b.at)
    .reduce(
      (rows, { line, at, height }) => rows.toSpliced(at, 0, { line, known: known[line.id], isRemoved: true, height }),
      rows as Row[],
    );

  return {
    isRead: cart !== null,
    last: cart?.last,
    isEmpty: lines.length === 0,
    rows: all,
    ...answer,
    set: (id: string, quantity: number) => change((lines) => setQuantity(lines, id, quantity)),
    leaveOut: (line: CartLine, extraId: string) => {
      const extras = line.extras.filter((extra) => extra.extraId !== extraId);
      change((lines) => replaceLine(lines, { ...line, extras }));
    },
    /** height: of its row, which it keeps */
    remove: (line: CartLine, height = 0) => {
      setRemoved([...removed, { line, height, at: all.findIndex((row) => row.line === line) }]);
      change((lines) => removeLine(lines, line.id));
    },
    bringBack: (line: CartLine) => {
      const before = all.slice(
        0,
        all.findIndex((row) => row.line === line),
      );
      setRemoved(removed.filter((one) => one.line !== line));
      change((lines) => lines.toSpliced(before.filter(({ isRemoved }) => !isRemoved).length, 0, line));
    },
  };
}

type Row = {
  line: CartLine;
  known?: Known;
  problem?: Problem;
  isBlocked?: boolean;
  isRemoved?: boolean;
  height?: number;
};
