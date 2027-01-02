import { orRenew } from './or-renew';

/** Only for whoever opens it. */
export const loadDialog = () => import('./dialog').then(({ Dialog }) => Dialog, orRenew);
export type LoadedDialog = Awaited<ReturnType<typeof loadDialog>>;
