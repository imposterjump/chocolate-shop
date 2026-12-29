/** Only for whoever opens it. Without a connection there is no dialog, and the line at the top of the page says why. */
export const loadDialog = () =>
  import('./dialog').then(
    ({ Dialog }) => Dialog,
    () => undefined,
  );
export type LoadedDialog = Awaited<ReturnType<typeof loadDialog>>;
