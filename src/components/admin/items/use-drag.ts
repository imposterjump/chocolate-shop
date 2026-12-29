import { type PointerEvent, useRef, useState } from 'react';

type Drag = { from: number; to: number; x: number; y: number; places: DOMRect[] };
const HOLD = 350; // a finger rests this long before it takes a photo along. Otherwise it scrolls the page
const MOVED = 6; // pixels that a hand moves by accident

/** Which place is closest to this point? */
const closest = (places: DOMRect[], x: number, y: number) => {
  const far = places.map((at) => Math.hypot(at.x + at.width / 2 - x, at.y + at.height / 2 - y));
  return far.indexOf(Math.min(...far));
};

/**
 * The order of a list by dragging. The one that is held follows the pointer, the others make room, and only when it is
 * let go the list changes. All places are measured once, so it works in rows and columns and in both directions.
 */
export function useDrag(onDrop: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<Drag>();
  const isHeld = useRef(false);

  const start = (event: PointerEvent<HTMLElement>, from: number, count: number) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const tiles = [...(event.currentTarget.parentElement?.children ?? [])].slice(0, count);
    const { clientX, clientY, pointerId, pointerType } = event;
    const end = new AbortController();
    const { signal } = end;
    let now: Drag = { from, to: from, x: 0, y: 0, places: [] };

    const hold = () => {
      now.places = tiles.map((tile) => tile.getBoundingClientRect());
      isHeld.current = true;
      setDrag(now);
    };
    const timer = pointerType === 'touch' ? setTimeout(hold, HOLD) : undefined;
    const stop = () => {
      clearTimeout(timer);
      end.abort();
      isHeld.current = false;
      setDrag(undefined);
    };
    const move = (event: globalThis.PointerEvent) => {
      const [x, y] = [event.clientX - clientX, event.clientY - clientY];
      if (!isHeld.current) {
        if (Math.hypot(x, y) < MOVED) return;
        if (timer) return stop();
        hold();
      }
      const place = now.places[from] as DOMRect;
      const to = closest(now.places, place.x + place.width / 2 + x, place.y + place.height / 2 + y);
      now = { ...now, x, y, to };
      setDrag(now);
    };
    const drop = () => {
      if (isHeld.current && now.to !== from) onDrop(from, now.to);
      if (isHeld.current && !timer) {
        // A mouse clicks when it lets go. That belongs to the dragging: it neither opens nor closes the photo
        const ignore = (event: Event) => event.stopPropagation();
        addEventListener('click', ignore, { capture: true });
        setTimeout(() => removeEventListener('click', ignore, { capture: true }));
      }
      stop();
    };
    const listen = (type: 'pointermove' | 'pointerup' | 'pointercancel', work: typeof move) =>
      addEventListener(type, (event) => event.pointerId === pointerId && work(event), { signal }); // no other finger
    listen('pointermove', move);
    listen('pointerup', drop);
    listen('pointercancel', stop);
    // Android opens the menu of the picture under a finger that rests, and takes the finger away from the page
    addEventListener('contextmenu', (event) => event.preventDefault(), { signal });
  };

  /** For each tile: while it is held the finger does not scroll. It has to listen before the finger comes. */
  const [stay] = useState(() => (tile: HTMLElement | null) => {
    const hold = (event: TouchEvent) => isHeld.current && event.preventDefault();
    tile?.addEventListener('touchmove', hold, { passive: false });
    return () => tile?.removeEventListener('touchmove', hold);
  });

  /** Where the tile with this number stands meanwhile. */
  const shift = (i: number) => {
    if (!drag) return undefined;
    const { from, to, x, y, places } = drag;
    if (i === from) return { translate: `${x}px ${y}px` };
    const at = i > from && i <= to ? i - 1 : i < from && i >= to ? i + 1 : i;
    const [old, next] = [places[i], places[at]];
    return old && next && { translate: `${next.x - old.x}px ${next.y - old.y}px` };
  };
  return { start, stay, shift, held: drag?.from };
}
