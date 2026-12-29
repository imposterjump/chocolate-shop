import type { Ground } from '@/generated/prisma/enums';
import { isStill } from '../movement';
import { coloursOf, GROUNDS, type Theme } from './colours';
import { type Draw, openGpu } from './gpu';

// Decides which places are painted, when and with what. How one picture is drawn stands in gpu.ts.
// <html> says what to do: data-theme which chocolate it is, the class "still" that nothing moves, data-at a frozen second.

export type Look = {
  ground: Ground;
  /** How steeply we look down */
  pitch: number;
  /** A stage is painted whenever it is in view, a tile only while it is live */
  always: boolean;
};

type Place = {
  canvas: HTMLCanvasElement;
  look: Look;
  target: number[]; // 18 for the colours, then the pitch
  current: number[]; // runs after the target, so colours melt
  light: { x: number; y: number; toX: number; toY: number };
  offset: number; // seconds, so that no two tiles move alike
  inView: boolean;
  live: boolean;
  fadesUntil: number;
  ringSince: number | null;
  // Read from the page once, and again after its size has changed
  measured: boolean;
  shift: [number, number];
  zoom: number;
};

const FRAME = 32; // ms, 30 pictures per second
const MELT = 0.045; // of the way to the new colour, per picture
const RING = 2600; // ms from the piece to the edge
const FADE = 900; // ms a tile goes on moving after it was left

const root = document.documentElement;
const places = new Map<HTMLCanvasElement, Place>();
const known = new WeakMap<HTMLCanvasElement, Place>(); // React may take a place away and bring it back

let draw: Draw | null = null;
let theme = themeNow();
let running = false;
let tooSlow = false;
let clock = 0; // ms of movement. Stands still while nothing moves, so nothing jumps afterwards
let lastPicture = 0;
let lastFrame = 0;
let counted = 0;
let spent = 0;

const isFrozen = () => tooSlow || isStill();
const isDue = (place: Place) => place.inView && (place.look.always || place.live || clock < place.fadesUntil);

const view = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const place = places.get(target as HTMLCanvasElement);
    if (place) place.inView = isIntersecting;
  }
  wake();
});
const sizes = new ResizeObserver(() => {
  for (const place of places.values()) place.measured = false;
  if (isFrozen()) paintAll();
});

new MutationObserver(() => {
  if (theme !== themeNow()) {
    theme = themeNow();
    for (const place of places.values()) {
      place.target = aim(place.look);
      place.current = [...place.target]; // at once: the page itself melts from one mode into the other
    }
  }
  paintAll();
  wake();
}).observe(root, { attributeFilter: ['data-theme', 'data-at', 'class'] });

const renew = openGpu((now) => {
  draw = now;
  paintAll();
  wake();
});

/** Called again for the same canvas, the liquid melts into its new look. Returns how to leave. */
export function register(canvas: HTMLCanvasElement, look: Look): () => void {
  const target = aim(look);
  const place: Place = known.get(canvas) ?? {
    canvas,
    look,
    target,
    current: [...target],
    light: { x: 0, y: 0, toX: 0, toY: 0 },
    offset: look.always ? 0 : (places.size + 1) * 7.3,
    inView: false,
    live: false,
    fadesUntil: 0,
    ringSince: null,
    measured: false,
    shift: [0, 0],
    zoom: 0,
  };
  Object.assign(place, { look, target, measured: false });
  known.set(canvas, place);
  places.set(canvas, place);
  canvas.oncontextrestored = renew;

  const piece = pieceOf(canvas);
  view.observe(canvas);
  sizes.observe(canvas);
  if (piece) sizes.observe(piece); // reports at once, that paints the only picture when nothing moves
  return () => {
    places.delete(canvas);
    view.unobserve(canvas);
    sizes.unobserve(canvas);
    if (piece) sizes.unobserve(piece);
  };
}

/** A tile is reached or left. */
export function setLive(canvas: HTMLCanvasElement, live: boolean) {
  const place = places.get(canvas);
  if (!place) return;
  if (place.live && !live) place.fadesUntil = clock + FADE;
  place.live = live;
  if (live && isFrozen()) paint(place);
  wake();
}

/** The light follows the pointer a little. Both run from -0.5 to 0.5, x to the right and y up. */
export function light(canvas: HTMLCanvasElement, x: number, y: number) {
  const place = places.get(canvas);
  if (place) Object.assign(place.light, { toX: x, toY: y });
}

/** One ring spreads from the piece: the answer to "Add to cart" and to a new box. */
export function ring(canvas: HTMLCanvasElement) {
  const place = places.get(canvas);
  if (place && !isFrozen()) place.ringSince = clock; // otherwise it would wait and come with the next movement
}

function wake() {
  if (running || !draw || isFrozen()) return;
  running = true;
  lastFrame = lastPicture = performance.now();
  requestAnimationFrame(loop);
}

function loop(now: number) {
  running = draw !== null && !isFrozen() && [...places.values()].some(isDue);
  if (!running) return;
  requestAnimationFrame(loop);
  watchSpeed(now - lastFrame);
  lastFrame = now;
  if (now - lastPicture < FRAME) return;
  clock += Math.min(now - lastPicture, 100);
  lastPicture = now;
  for (const place of places.values()) if (isDue(place)) paint(place);
}

/** A device that cannot keep up gets a still picture instead of a stuttering one. Long gaps are a hidden tab. */
function watchSpeed(gap: number) {
  if (counted === 60 || gap > 500) return;
  counted++;
  spent += gap;
  tooSlow = counted === 60 && spent / counted > 40;
}

function paintAll() {
  for (const place of places.values()) if (place.look.always || place.live) paint(place);
}

function paint(place: Place) {
  if (!draw || !(place.measured || measure(place))) return;
  const { canvas, current, target, light, offset, shift, zoom } = place;
  const frozen = isFrozen();
  const { ribbon, film } = GROUNDS[theme];

  for (const [i, wanted] of target.entries()) current[i] = frozen ? wanted : mix(current[i] ?? wanted, wanted, MELT);
  light.x = mix(light.x, light.toX, 0.06);
  light.y = mix(light.y, light.toY, 0.06);
  const spread = place.ringSince === null || frozen ? 1 : (clock - place.ringSince) / RING;
  if (spread >= 1) place.ringSince = null;

  const colour = (at: number) => current.slice(at * 3, at * 3 + 3);
  draw(canvas, {
    uRes: [canvas.width, canvas.height],
    uShift: shift,
    uLight: [light.x, light.y],
    uFilm: film,
    uT: [Number(root.dataset.at ?? 18 + clock / 1000) + offset],
    uPitch: current.slice(18),
    uZoom: [zoom],
    uRing: [spread < 1 ? spread : 0],
    uCalm: [0.58],
    uRib: [ribbon],
    uDeep: colour(0),
    uBody: colour(1),
    uShine: colour(2),
    uAir: colour(3),
    uEdge: colour(4),
    uRibbon: colour(5),
  });
  canvas.dataset.painted = '';
}

/** Where the piece stands decides where the rings begin and how near the floor is. False while the place has no size. */
function measure(place: Place): boolean {
  const { canvas } = place;
  const box = canvas.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return false;
  // The liquid has hardly any detail: drawn smaller and scaled up nobody sees the difference, and the device stays cool.
  // Only on the fine screen of a phone the edge of the ribbon would show steps
  const wide = devicePixelRatio < 2 ? box.width * 0.62 : Math.max(box.width, 390);
  canvas.width = Math.round(Math.min(wide, 1100));
  canvas.height = Math.round((canvas.width * box.height) / box.width);

  const piece = pieceOf(canvas)?.getBoundingClientRect();
  if (piece?.height) {
    const x = (piece.left + piece.width / 2 - box.left) / box.width;
    const y = (piece.top + piece.height * 0.6 - box.top) / box.height;
    place.shift = [((x * 2 - 1) * box.width) / box.height, 1 - y * 2];
    place.zoom = (3.1 * box.height) / piece.height;
  } else {
    place.shift = [0, 0];
    place.zoom = 4.5;
  }
  place.measured = true;
  return true;
}

const aim = ({ ground, pitch }: Look) => [...coloursOf(theme, ground), pitch];
const mix = (from: number, to: number, part: number) => from + (to - from) * part;
const pieceOf = (canvas: HTMLCanvasElement) => canvas.parentElement?.querySelector('[data-piece]');

function themeNow(): Theme {
  return root.dataset.theme === 'dark' ? 'dark' : 'light';
}
