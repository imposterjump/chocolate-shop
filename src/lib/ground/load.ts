import { whenIdle } from '../idle';

type Engine = typeof import('./engine');
let engine: Promise<Engine> | undefined;

/**
 * Loaded once per page, and only when the phone has nothing better to do: the page is complete without it.
 * If it cannot be loaded nothing happens, the gradient stays, and the next page tries again.
 */
export function withEngine(use: (engine: Engine) => void) {
  engine ??= new Promise((resolve) => whenIdle(() => resolve(import('./engine'))));
  engine.then(use, () => {
    engine = undefined;
  });
}

/** One ring spreads through the liquid of the stage on which this element stands. */
export function ringAround(element: Element | null) {
  const canvas = element?.closest('.stage')?.querySelector('canvas');
  if (canvas) withEngine(({ ring }) => ring(canvas));
}
