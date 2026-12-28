import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { open, PAGES } from '../../scripts/pages.mjs';

for (const one of PAGES) {
  for (const theme of ['light', 'dark'] as const) {
    test(`axe finds nothing on "${one.name}", ${theme}`, async ({ page, isMobile, locale }) => {
      test.skip(!isMobile && one.phone === true, 'Only on phones');
      await open(page, one, { lang: locale?.slice(0, 2), theme });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html.slice(0, 120)).join(' | ')}`),
      ).toEqual([]);
    });
  }
}
