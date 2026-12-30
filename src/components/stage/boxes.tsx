'use client';

import { type KeyboardEvent, type MouseEvent, type ReactNode, useEffect, useState, useSyncExternalStore } from 'react';
import { Icon } from '@/components/ui/icon';
import { LinkButton } from '@/components/ui/link-button';
import { Photo } from '@/components/ui/photo';
import type { Ground } from '@/generated/prisma/enums';
import { Link } from '@/i18n/navigation';
import { ringAround } from '@/lib/ground/load';
import { whenIdle } from '@/lib/idle';
import { isCalm, onMovement } from '@/lib/movement';
import type { PhotoInfo } from '@/lib/photo';
import { recall, remember } from '@/lib/session';
import { sizesOf } from './piece';
import { Stage } from './stage';
import { Travels } from './travels';
import { useTurn } from './use-turn';

type Box = {
  slug: string;
  name: string;
  text: string;
  ground: Ground;
  hasPlaque: boolean;
  /** Without a background, or none at all */
  photo?: PhotoInfo;
  alt: string;
  price: ReactNode;
};
type Props = {
  boxes: [Box, ...Box[]];
  texts: { see: string; label: string; stop: string; start: string };
  /** On top of the glass */
  row?: ReactNode;
  /** Something else than the names and the price of the boxes. They go on taking turns behind it */
  slab?: ReactNode;
};

/** The box that was on the stage at last, so that "Back" finds it again. Set only in the browser, gone with the document */
let last: string | undefined;

/**
 * The boxes of the landing page take turns: one sinks into the liquid, the next one rises out of it (FR-HOM-02, 03).
 * The clock is the line under the current box, an animation in boxes.css. Whenever it is full the next one comes, there is
 * no other timer.
 */
export function Boxes({ boxes, texts, row, slab }: Props) {
  const [first] = useState(() => boxes.find(({ slug }) => slug === last)?.slug ?? boxes[0].slug);
  const { stage, turn, choose, goOn } = useTurn(first);
  const [leaves, setLeaves] = useState(false);
  const [stopped, setStopped] = useState(false);
  const calm = useSyncExternalStore<boolean | undefined>(onMovement, isCalm, () => undefined); // the server cannot know
  const clock = stopped || calm ? 'off' : calm === false && !turn.move ? 'runs' : undefined;

  const find = (slug: string) => boxes.find((box) => box.slug === slug) ?? boxes[0];
  const box = find(turn.goal);
  const piece = find(turn.shown);
  // What the shelf sells: the box one chose, but never the next one of the clock while the old one is still seen
  const offer = turn.byHand ? box : piece;

  useEffect(() => {
    last = offer.slug;
  }, [offer.slug]);

  useEffect(() => {
    setStopped(recall('turns') === 'off');
    const area = stage.current;
    if (!area) return;
    // The other covers, as soon as the page is ready
    whenIdle(() => {
      for (const img of area.querySelectorAll('img')) img.loading = 'eager';
    });

    let inView = true;
    const look = () => {
      area.toggleAttribute('data-waits', !inView || document.hidden);
      // A hidden tab is not drawn, so the clock would run on. To be asked for makes it stop at once
      if (document.hidden) area.getAnimations({ subtree: true });
    };
    const watch = new IntersectionObserver(
      (seen) => {
        inView = (seen.at(-1)?.intersectionRatio ?? 0) >= 0.35;
        look();
      },
      { threshold: 0.35 },
    );
    watch.observe(area);
    document.addEventListener('visibilitychange', look);
    return () => {
      watch.disconnect();
      document.removeEventListener('visibilitychange', look);
    };
  }, [stage]);

  /** All others in the order of their turn, or backwards */
  const others = (step: 1 | -1) => {
    const at = boxes.indexOf(box);
    const next = [...boxes.slice(at + 1), ...boxes.slice(0, at)].map(({ slug }) => slug);
    return step === 1 ? next : next.reverse();
  };

  const switchClock = () => {
    remember('turns', stopped ? 'on' : 'off');
    setStopped(!stopped);
  };

  const line = (one: Box) => (
    <Line
      key={one.slug}
      box={one}
      isCurrent={one === box}
      clock={one === box ? clock : undefined}
      onPress={() => one !== box && choose(one.slug)}
      onFull={() => goOn(others(1))}
    />
  );

  return (
    <Stage
      ref={stage}
      ground={piece.ground}
      hasPlaque={piece.hasPlaque}
      onSwipe={(step) => choose(others(step)[0] ?? box.slug)}
    >
      {!slab && (
        <div className="say">
          {boxes.map(({ slug, name, text }) => (
            <div key={slug} data-on={slug === box.slug || undefined} className="word">
              <h2 className="display">{name}</h2>
              <p>{text}</p>
            </div>
          ))}
        </div>
      )}
      <p role="status" className="sr-only">
        {turn.byHand && box.text}
      </p>

      <Travels slug={leaves ? piece.slug : undefined}>
        <div data-piece className="piece">
          {boxes.map(({ slug, photo, alt }) => (
            <div key={slug} data-turn={slug} hidden={slug !== piece.slug} className={turn.move}>
              {photo && <Photo photo={photo} alt={alt} sizes={sizesOf(photo)} first={slug === first} />}
            </div>
          ))}
          <Link
            href={`/shop/${piece.slug}`}
            onNavigate={() => {
              setLeaves(true);
              ringAround(stage.current);
            }}
            tabIndex={-1}
            aria-hidden="true"
            className="absolute inset-x-[7%] inset-y-[20%] min-h-11 min-w-11" // the box alone, not the liquid around it
          />
        </div>
      </Travels>

      {slab && boxes.length > 1 && (
        <div inert className="turns sr-only">
          {line(box)}
        </div> // nobody sees it, but it is the clock
      )}
      {slab ?? (
        <div className="slab shelf">
          {row}
          {boxes.length > 1 && (
            <fieldset aria-label={texts.label} className="turns">
              {boxes.map(line)}
              <button
                type="button"
                onClick={switchClock}
                aria-label={stopped ? texts.start : texts.stop}
                className="pause"
              >
                <Icon name={stopped ? 'play' : 'pause'} className="size-4.5" />
              </button>
            </fieldset>
          )}
          <p>{offer.price}</p>
          <LinkButton href={`/shop/${offer.slug}`} onNavigate={() => setLeaves(true)}>
            {texts.see}
            <span className="sr-only">{` ${offer.name}`}</span>
          </LinkButton>
        </div>
      )}
    </Stage>
  );
}

type LineProps = {
  box: Box;
  isCurrent: boolean;
  /** Undefined while it waits for its box, and on all others */
  clock?: 'runs' | 'off';
  onPress: () => void;
  onFull: () => void;
};

/** One line per box. It is a button, but without JavaScript it is what it says in the address: a link to the item. */
function Line({ box, isCurrent, clock, onPress, onFull }: LineProps) {
  const press = (event: MouseEvent | KeyboardEvent) => {
    event.preventDefault();
    onPress();
  };
  return (
    <Link
      href={`/shop/${box.slug}`}
      role="button"
      aria-pressed={isCurrent}
      data-clock={clock}
      onClick={press}
      onKeyDown={(event) => event.key === ' ' && press(event)}
      onAnimationIteration={onFull}
    >
      <span className="max-lg:sr-only">{box.name}</span>
      <i />
    </Link>
  );
}
