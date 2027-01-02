import type { Page } from '@playwright/test';

/** What has the focus, if nobody can see that: no ring, something lies on it, out of the window. "nothing" if it is lost. */
export const unseen = (page: Page) =>
  page.evaluate(() => {
    const one = document.activeElement;
    const box = one?.getClientRects()[0];
    if (!one || !box || one === document.body) return 'nothing';
    const there = document.elementFromPoint(box.left + box.width / 2, box.top + Math.min(box.height, 44) / 2);
    const whole = one.closest('label') ?? one;
    const rings = [getComputedStyle(one), getComputedStyle(one, '::after'), getComputedStyle(whole)];
    const isSeen = whole.contains(there) && rings.some((ring) => ring.outlineStyle !== 'none');
    return isSeen ? '' : `${one.tagName} ${one.getAttribute('name') ?? one.textContent}`;
  });

/**
 * What has the focus, if it stands behind the header, or its name does. Measured, because a field can have the focus and
 * nobody sees it.
 */
export const covered = (page: Page, what: 'itself' | 'name' = 'itself') =>
  page.evaluate((what) => {
    const [one, header] = [document.activeElement, document.querySelector<HTMLElement>('.header')];
    if (!one || !header || one === document.body || one.closest('.header, .skip')) return '';
    const { top, height } =
      (what === 'name' && (one as HTMLInputElement).labels?.[0]?.getBoundingClientRect()) ||
      one.getBoundingClientRect();
    // As high as it is, also while it is still on its way back
    const free = top + Math.min(height, 44) - header.offsetHeight;
    return free < Math.min(height, 44) / 2 ? `${one.tagName} ${one.getAttribute('name') ?? one.textContent}` : '';
  }, what);
