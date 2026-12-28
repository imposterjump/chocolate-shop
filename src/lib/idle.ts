/** Runs when the phone has nothing better to do. Safari does not know requestIdleCallback. */
export function whenIdle(run: () => void) {
  if ('requestIdleCallback' in window) window.requestIdleCallback(run);
  else setTimeout(run, 200);
}
