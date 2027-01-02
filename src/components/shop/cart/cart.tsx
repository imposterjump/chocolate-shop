'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type CSSProperties, useEffect, useEffectEvent, useState } from 'react';
import { Piece } from '@/components/stage/piece';
import { Stage } from '@/components/stage/stage';
import { Travels } from '@/components/stage/travels';
import { Bar } from '@/components/ui/bar';
import { goBack } from '@/components/ui/focus-on-change';
import { LinkButton, TextLink } from '@/components/ui/link-button';
import { useRouter } from '@/i18n/navigation';
import type { Cart as Stored } from '@/lib/cart';
import { readDraft } from '@/lib/checkout';
import { MAX_QUANTITY } from '@/lib/limits';
import { forget, recall } from '@/lib/session';
import type { Quote } from '@/lib/types';
import { apart, joinWords } from '@/lib/words';
import { Line, LineShape, RemovedLine } from './line';
import { Total } from './total';
import { readCart } from './use-cart';
import { useLines } from './use-lines';

/** After the next picture: the line, or the button that has just taken its place. */
const focusOn = (id: string, inside?: 'button') =>
  requestAnimationFrame(() => {
    const line = document.getElementById(id);
    (inside ? line?.querySelector<HTMLElement>(inside) : line)?.focus();
  });

/**
 * The items are the page (FR-CRT-02). How the total is made up belongs to the checkout.
 * idle: what stands on the stage as long as nothing was ever added.
 */
export function Cart({ idle }: { idle: NonNullable<Stored['last']> }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [{ isPickup = false, code }] = useState(readDraft); // chosen at the checkout, before coming back
  const { isRead, last, isEmpty, rows, quote, state, set, leaveOut, remove, bringBack } = useLines({ isPickup, code });
  const [leftOut] = useState(() => recall('left out')); // from "Order it again"
  const [isTold, setIsTold] = useState(false);
  const blocked = rows.find((row) => row.isBlocked);
  if (isTold && !blocked) setIsTold(false);
  const piece = last ?? (isRead ? idle : undefined);
  const count = rows.reduce((sum, { line, isRemoved }) => sum + (isRemoved ? 0 : line.quantity), 0);
  // Said instead of "Checkout", before anybody fills in a form that the shop would refuse. A line with a problem comes first
  const stop = quote?.paused ? t('cart.paused') : !blocked && count > MAX_QUANTITY && t('cart.limit');

  // Whoever comes back from changing a line without saving has given that up
  useEffect(() => {
    forget('left out');
    for (const { id } of readCart().lines) forget(`choice ${id}`);
  }, []);
  // As the arrow in the header does
  const onKey = useEffectEvent(({ key }: KeyboardEvent) => {
    if (key !== 'Escape' || document.querySelector('.menu')) return;
    if (!goBack('/cart', router)) router.push('/shop');
  });
  useEffect(() => {
    const press = (event: KeyboardEvent) => onKey(event);
    addEventListener('keydown', press, { capture: true }); // before the phone menu takes itself away
    return () => removeEventListener('keydown', press, { capture: true });
  }, []);

  return (
    <div className="item">
      <p role="status" className="sr-only">
        {(!isRead || (!isEmpty && !quote && state === 'ASKING')) && t('common.loading')}
      </p>
      <Stage ground={piece?.ground ?? 'PLAIN'} hasPlaque={piece?.hasPlaque ?? false}>
        {piece?.photo && (
          <Travels slug={piece.slug}>
            <Piece photo={piece.photo} alt="" first />
          </Travels>
        )}
        <section className="slab cart">
          <header>
            <h1 className="display">{t(isRead && rows.length === 0 ? 'cart.emptyTitle' : 'cart.title')}</h1>
            {!isEmpty && !isPickup && <Way quote={quote} />}
          </header>
          {isRead && leftOut && (
            <p role="status" className="mb-4 font-medium">
              {t('cart.leftOut', { names: leftOut })}
            </p>
          )}

          {(!isRead || rows.length > 0) && (
            <ul>
              {!isRead && [1, 2, 3].map((n) => <LineShape key={n} />)}
              {rows.map(({ line, known, problem, isRemoved, height = 0 }) => {
                if (!known) return <LineShape key={line.id} />;
                if (isRemoved) {
                  const undo = () => {
                    bringBack(line);
                    focusOn(line.id);
                  };
                  return <RemovedLine key={line.id} id={line.id} name={known.name} height={height} onUndo={undo} />;
                }
                return (
                  <Line
                    key={line.id}
                    line={line}
                    known={known}
                    problem={problem}
                    onQuantity={(quantity) => set(line.id, quantity)}
                    onSettle={(quantity) => {
                      set(line.id, quantity);
                      focusOn(line.id); // its button is gone
                    }}
                    onRemove={() => {
                      remove(line, document.getElementById(line.id)?.offsetHeight);
                      focusOn(line.id, 'button');
                    }}
                    onWithout={(extraId) => {
                      leaveOut(line, extraId);
                      focusOn(line.id);
                    }}
                  />
                );
              })}
            </ul>
          )}

          {isRead && isEmpty && (
            <div className="none">
              {rows.length === 0 && <p>{t('cart.emptyText')}</p>}
              <LinkButton href="/shop">{t('common.do.seeAll')}</LinkButton>
            </div>
          )}
          {!isEmpty && quote && quote.allergens.length > 0 && (
            <p className="contains">
              {t('common.contains', {
                list: joinWords(
                  quote.allergens.map((allergen) => t(`common.allergen.${allergen}`)),
                  locale,
                ),
              })}
            </p>
          )}
          <p role="status">
            {isTold &&
              blocked?.known &&
              !quote?.paused &&
              t('cart.problem.first', { name: apart(blocked.known.name[locale]) })}
          </p>
          {!isEmpty && (
            <Bar>
              <p role="status" className="basis-full font-medium empty:hidden">
                {stop}
              </p>
              <Total quote={quote} state={state} />
              {!stop && (
                <LinkButton
                  href="/checkout"
                  onNavigate={(event) => {
                    if (!blocked) return;
                    event.preventDefault();
                    setIsTold(true);
                    focusOn(blocked.line.id);
                  }}
                >
                  {t('cart.checkout')}
                </LinkButton>
              )}
              <p>
                <TextLink href="/shop">{t('cart.continue')}</TextLink>
              </p>
            </Bar>
          )}
        </section>
      </Stage>
    </div>
  );
}

/** "2 more boxes and delivery is free", on a line that fills up. Its place is there from the beginning. */
function Way({ quote }: { quote?: Quote }) {
  const t = useTranslations('cart');
  const { itemCount = 0, itemsUntilFree = 0 } = quote ?? {};
  const part = itemCount && itemCount / (itemCount + itemsUntilFree);
  return (
    <p className="way" style={{ '--part': `${part * 100}%` } as CSSProperties}>
      {itemCount > 0 && (itemsUntilFree > 0 ? t('toFree', { count: itemsUntilFree }) : t('isFree'))}
    </p>
  );
}
