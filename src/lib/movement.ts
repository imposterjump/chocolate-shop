// Whether things may move by themselves. One place says it: the class "still" on <html>.

/**
 * What the visitor chose wins, otherwise the setting of the device. ?at=20 freezes the liquid at that second for
 * screenshots, never in the real shop. It also runs as text, so it may only use what stands inside it.
 */
export function startMovement(canFreeze: boolean) {
  const page = document.documentElement;
  const at = canFreeze ? new URLSearchParams(location.search).get('at') : null;
  let choice: string | null = null;
  try {
    choice = localStorage.getItem('movement');
  } catch {
    // Storage is blocked: the device decides
  }
  if (at) page.dataset.at = String(Number(at));
  if (at || (choice ? choice === 'off' : matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    page.classList.add('still');
  }
}

/** For the layout: the same before anything is painted. */
export const movementScript = (canFreeze: boolean) => `(${startMovement})(${canFreeze})`;

export const isStill = () => document.documentElement.classList.contains('still');

/** For the boxes, which move with CSS: who asked the device for calm sees none of it, even after starting the liquid. */
export const isCalm = () => isStill() || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function setStill(still: boolean) {
  document.documentElement.classList.toggle('still', still);
  try {
    localStorage.setItem('movement', still ? 'off' : 'on');
  } catch {
    // Storage is blocked: it holds for this page
  }
}

/** For useSyncExternalStore: tells when it was switched, no matter where. */
export function onMovement(tell: () => void) {
  const watcher = new MutationObserver(tell);
  watcher.observe(document.documentElement, { attributeFilter: ['class'] });
  return () => watcher.disconnect();
}
