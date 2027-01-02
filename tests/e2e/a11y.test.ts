import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { fillCart, open } from '../../scripts/open.mjs';
import { PAGES } from '../../scripts/pages.mjs';
import { stateOf } from './team';

for (const one of PAGES) {
  test.describe(one.name, () => {
    if (one.isTeam) test.use({ storageState: stateOf('owner') });

    for (const theme of ['light', 'dark'] as const) {
      test(`axe finds nothing, ${theme}`, async ({ browser, page, isMobile, locale }) => {
        test.skip(!isMobile && one.phone === true, 'Only on phones');
        if (one.isFull || one.isOmar)
          await page.context().setStorageState(await fillCart(browser, { isOmar: one.isOmar }));
        await open(page, one, { lang: locale?.slice(0, 2), theme });
        await expect(page).toHaveTitle(/./); // may arrive a moment after the page
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html.slice(0, 120)).join(' | ')}`),
        ).toEqual([]);
      });
    }
  });
}
