import { useRef, useState } from 'react';
import { ringAround } from '@/lib/ground/load';
import { isStill } from '@/lib/movement';

/** `goal` is what was asked for, `shown` is what stands on the stage. They differ while one leaves for the other. */
type Turn = { goal: string; shown: string; move?: 'sinks' | 'rises'; byHand?: boolean };

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const reducesMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The photo of a piece, asked for now, and once more if it failed before (ui/photo.tsx): the connection may be back. */
export function askFor(stage: HTMLElement | null, name: string) {
  const img = stage?.querySelector<HTMLImageElement>(`[data-turn="${name}"] > img`);
  if (!img) return;
  img.loading = 'eager';
  if (img.hidden) {
    img.hidden = false;
    img.setAttribute('srcset', img.srcset);
  }
  return img;
}

/**
 * One piece sinks into the liquid, the liquid closes, the next one rises out of it (DESIGN, "The turn of the boxes").
 * All pieces stand on the stage from the beginning, each in an element with data-turn="<its name>". turn.css moves them.
 */
export function useTurn(first: string) {
  const [turn, setTurn] = useState<Turn>({ goal: first, shown: first });
  const now = useRef(turn); // the same, for what goes on while React draws
  const isTurning = useRef(false);
  const stage = useRef<HTMLElement>(null);

  const change = (news: Partial<Turn>) => {
    now.current = { ...now.current, ...news };
    setTurn(now.current);
  };

  async function turnTo(goal: string, byHand: boolean) {
    change({ goal, byHand });
    if (isTurning.current) return; // the turn that is running brings it
    isTurning.current = true;
    while (now.current.goal !== now.current.shown) {
      const moves = !isStill() && !reducesMotion();
      if (moves) {
        change({ move: 'sinks' });
        await wait(260);
        ringAround(stage.current);
        await wait(420);
      }
      let next: string;
      do {
        next = now.current.goal;
        const photo = askFor(stage.current, next);
        // Until it can be painted at once. After 4 seconds the piece comes without it
        if (photo) await Promise.race([photo.decode().catch(() => null), wait(4000)]);
      } while (next !== now.current.goal); // somebody chose another one meanwhile
      change({ shown: next, move: moves ? 'rises' : undefined });
      if (moves) {
        ringAround(stage.current);
        await wait(1150);
      }
      change({ move: undefined });
    }
    isTurning.current = false;
  }

  /** Chosen by hand: it comes at once, with or without its photo. Of several choices the last one counts. */
  const choose = (name: string) => void turnTo(name, true);

  /** The clock waits for no photo: it brings the first of these that has one. Those before it are asked for again. */
  function goOn(names: string[]) {
    const next = names.find((name) => {
      const img = askFor(stage.current, name);
      return img?.complete && img.naturalWidth > 0;
    });
    if (next) void turnTo(next, false);
  }

  return { stage, turn, choose, goOn };
}
