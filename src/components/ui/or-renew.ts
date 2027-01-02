import { hasConnection } from '@/lib/connection';

/**
 * When a part that is loaded late does not come. Without a connection nothing opens, and the line at the top of the page
 * says why. If the shop answers, it is newer than this page and no longer has its files: the page is read again.
 */
export const orRenew = async () => {
  if (await hasConnection()) location.reload();
  return undefined;
};
