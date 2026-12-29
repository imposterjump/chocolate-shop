/** Asked before a page with a form is read again: without a connection a refresh would lose the whole page. */
export const hasConnection = () =>
  fetch('/api/health', { cache: 'no-store', signal: AbortSignal.timeout(5_000) }).then(
    ({ ok }) => ok,
    () => false,
  );
