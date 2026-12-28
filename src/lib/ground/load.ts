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

/** Safari does not know requestIdleCallback. */
function whenIdle(run: () => void) {
  if ('requestIdleCallback' in window) window.requestIdleCallback(run);
  else setTimeout(run, 200);
}
