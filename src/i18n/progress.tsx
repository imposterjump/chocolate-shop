'use client';

import { useLinkStatus } from 'next/link';

/** Inside every Link: a thin line runs through what was pressed, until the next page is there. */
export function Progress() {
  return useLinkStatus().pending && <i className="progress" />;
}
