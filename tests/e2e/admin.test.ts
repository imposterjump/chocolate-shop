import { expect, type Locator, type Page, test } from '@playwright/test';
import { account, adminPages, anotherAddress, stateOf } from './team';

// The sample page: a table of four clients, two notes, and a button that counts as a change
const SAMPLE = '/en/style/admin';
/** Where its links lead somebody who is not signed in */
const AWAY = '/en/admin/login';
const bar = (page: Page) => page.locator('.bar');
const note = (page: Page) => page.getByLabel('For the kitchen');
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const question = (page: Page) => page.getByRole('dialog', { name: 'Leave without saving?' });

test('the owner sees seven pages, staff three, and the number of new orders is plain text', async ({ page }) => {
  await page.goto(`${SAMPLE}?orders=100`);
  await expect(await adminPages(page)).toHaveText([
    'Dashboard',
    'Orders100 new',
    'Clients',
    'Stock',
    'Chocolates',
    'Discount codes',
    'Settings',
  ]);
  await page.goto(`${SAMPLE}?role=staff&orders=0`);
  const forStaff = await adminPages(page);
  await expect(forStaff).toHaveText(['Orders', 'Stock', 'Settings']);
  await expect(forStaff.last()).toHaveAttribute('href', '/en/admin/settings/me'); // the only part they may open
});

test('the page one is on is marked and in sight, in both directions', async ({ page }) => {
  const isPhone = (page.viewportSize()?.width ?? 0) < 901;
  for (const language of ['en', 'ar']) {
    await page.goto(`/${language}/style/admin?page=settings/anything`);
    if (isPhone) await page.locator('.menu-button').click();
    const current = page.locator(`${isPhone ? '.menu' : '.sidebar'} [aria-current=page]`);
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAttribute('href', `/${language}/admin/settings`);
    await expect(current).toBeInViewport({ ratio: 1 });
  }
});

test('a whole row leads to its page, and a button in it still does its own work', async ({ page }) => {
  await page.goto(SAMPLE);
  const row = (name: string) => page.getByRole('row').filter({ hasText: name });
  await row('Omar Al Farsi').getByRole('button', { name: 'Restore' }).click();
  await expect(bar(page)).toContainText('1 unsaved change');
  await expect(page).toHaveURL(SAMPLE);
  await bar(page).getByRole('button', { name: 'Discard' }).click();

  // forced: the link of the first cell lies over the others
  const press = async (cell: Locator) => {
    await cell.evaluate((el) => el.scrollIntoView({ block: 'center' })); // not behind the bar
    await cell.click({ force: true });
  };
  await press(row('Layla Haddad').getByRole('cell').last());
  await expect(page).toHaveURL(/client=0$/);
  await press(row('Sara Khan').getByRole('cell').nth(2));
  await expect(page).toHaveURL(/client=3$/);
});

test('a very long email address pushes nothing out of the table', async ({ page }) => {
  for (const language of ['en', 'ar']) {
    await page.goto(`/${language}/style/admin`);
    for (const width of [320, 390, 700, 901, 960]) {
      await page.setViewportSize({ width, height: 700 });
      const outside = await page.locator('.rows').evaluate((rows) => {
        const { left, right } = rows.getBoundingClientRect();
        const cells = [...rows.querySelectorAll('td, bdi, td button')].map((cell) => cell.getBoundingClientRect());
        return cells.filter((cell) => cell.left < left - 1 || cell.right > right + 1).length;
      });
      expect(outside, `${language} ${width}`).toBe(0);
    }
  }
});

test('the chocolate around the pages is a still picture of the mode', async ({ page }) => {
  const isPhone = (page.viewportSize()?.width ?? 0) < 901;
  const frame = page.locator(isPhone ? '.header' : '.sidebar');
  for (const mode of ['light', 'dark']) {
    await page.goto(SAMPLE);
    await page.evaluate((mode) => localStorage.setItem('theme', mode), mode);
    await page.reload();
    await expect(frame).toHaveCSS('background-image', new RegExp(`/ground-${mode}\\.`));
  }
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('on a phone the header says how many orders are new, and leads to them', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 901, 'A wide screen has the sidebar');
  await page.goto(`${SAMPLE}?orders=5`);
  const news = page.getByRole('banner').getByRole('link', { name: '5 new' });
  await expect(news).toHaveAttribute('href', '/en/admin/orders?tab=new');
  await page.goto(`${SAMPLE}?orders=0`);
  await expect(page.getByRole('banner').getByRole('link')).toHaveCount(1); // only the name of the shop
});

test('what has the focus never stands behind the header, by keyboard and after a "Save" that did not work', async ({
  browser,
  baseURL,
  viewport,
}) => {
  test.skip((viewport?.width ?? 0) >= 901, 'A wide screen has the sidebar');
  const context = await browser.newContext({ baseURL, viewport, storageState: stateOf('owner') });
  const page = await context.newPage();
  await page.goto('/en/admin/items/new', { waitUntil: 'networkidle' });
  // Measured, because a field can have the focus and nobody sees it
  const hidden = (what: 'field' | 'name') =>
    page.evaluate((what) => {
      const [one, header] = [document.activeElement, document.querySelector('.header')];
      if (!one || !header || one === document.body || one.closest('.header, .skip')) return '';
      const { top, height } =
        (what === 'name' && (one as HTMLInputElement).labels?.[0]?.getBoundingClientRect()) ||
        one.getBoundingClientRect();
      // As high as it is, also while it is still on its way back
      const free = top + Math.min(height, 44) - (header as HTMLElement).offsetHeight;
      return free < Math.min(height, 44) / 2 ? `${one.tagName} ${one.getAttribute('name') ?? one.textContent}` : '';
    }, what);

  await page.getByLabel('Visible in the shop').check(); // for that it needs a name, far above
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await bar(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByLabel('Name (English)')).toBeFocused();
  await expect.poll(() => hidden('name')).toBe('');

  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.locator('main button, main a, main input').last().focus();
  for (let n = 0; n < 40; n++) {
    await page.keyboard.press('Shift+Tab');
    await expect.poll(() => hidden('field')).toBe(''); // Safari scrolls a moment later
  }
  await context.close();
});

test('the bar is there as long as something is not saved', async ({ page }) => {
  await page.goto(SAMPLE);
  await expect(bar(page)).toBeEmpty();
  await note(page).fill('No nuts');
  await expect(bar(page)).toContainText('1 unsaved change');
  await page.getByRole('button', { name: 'Remove photo' }).click();
  await expect(bar(page)).toContainText('2 unsaved changes');
  await bar(page).getByRole('button', { name: 'Undo' }).click();
  await expect(bar(page)).toContainText('1 unsaved change');
  await expect(title(page)).toBeFocused(); // the pressed button is gone
  await expect(bar(page)).toBeInViewport({ ratio: 1 });

  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(note(page)).toHaveValue('');
  await expect(bar(page)).toBeEmpty();
  await expect(title(page)).toBeFocused();
});

test('whoever leaves with changes is asked first', async ({ page }) => {
  await page.goto(SAMPLE);
  await note(page).fill('No nuts');
  await (await adminPages(page)).last().click();
  await expect(question(page).getByRole('button', { name: 'Stay here' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(question(page)).toHaveCount(0);
  await expect(note(page)).toHaveValue('No nuts');

  const menu = page.locator('.menu');
  if (await menu.count()) await page.keyboard.press('Escape'); // on a phone one is back in the menu
  await expect(menu).toHaveCount(0);
  await page.getByRole('link', { name: 'Home page' }).click(); // the name of the shop: here it leads to the first page
  await expect(question(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(SAMPLE);

  // "Leave" holds for one click: this row leads back to the same page, and the note is still there
  await page.getByRole('link', { name: 'Layla Haddad' }).click();
  await question(page).getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL(/client=0$/);
  await expect(note(page)).toHaveValue('No nuts');

  await (await adminPages(page)).last().click();
  await question(page).getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL(AWAY);
});

test('one question is enough, also when the whole document changes', async ({ page }) => {
  let asked = 0;
  page.on('dialog', (dialog) => {
    asked += 1;
    return dialog.accept();
  });
  await page.goto(SAMPLE, { waitUntil: 'networkidle' }); // a page that starts takes away what it does not know
  // A plain link, such as the one to the other language
  await page.locator('.sheet').evaluate((sheet) => {
    sheet.insertAdjacentHTML('afterbegin', '<a href="/ar/style/admin">عربي</a>');
  });
  await note(page).fill('No nuts');
  await page.getByRole('link', { name: 'عربي' }).click();
  await question(page).getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL('/ar/style/admin');
  expect(asked).toBe(0);

  // Closing or reloading: here only the browser can ask. What is typed before the page listens does not count
  await page.waitForLoadState('networkidle');
  await page.locator('.sheet input').first().fill('بدون مكسرات');
  await page.reload();
  expect(asked).toBe(1);
  await page.reload();
  expect(asked).toBe(1);

  // "Leave" did not lead away, because this row belongs to the same page: from the next click on it is asked again
  const field = page.locator('.sheet input').first();
  await page.waitForLoadState('networkidle');
  await field.fill('بدون مكسرات');
  await page.locator('.rows a').first().click();
  await page.getByRole('dialog').getByRole('button').last().click();
  await expect(page).toHaveURL(/client=0$/);
  await field.click();
  await page.reload();
  expect(asked).toBe(2);
});

test('nobody is asked without changes, for a new tab or after "Discard"', async ({ page, context }) => {
  await page.goto(SAMPLE);
  await note(page).fill('No nuts');
  const opened = context.waitForEvent('page');
  await title(page).evaluate((h1) => h1.insertAdjacentHTML('beforebegin', '<a href="/en/admin">Another page</a>'));
  await page.getByRole('link', { name: 'Another page' }).click({ modifiers: ['ControlOrMeta'] });
  await (await opened).close();
  await expect(question(page)).toHaveCount(0);

  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await (await adminPages(page)).last().click();
  await expect(page).toHaveURL(AWAY);
});

test('signing in says when it did not work, and never puts the password in the address', async ({ page }) => {
  await page.setExtraHTTPHeaders(anotherAddress());
  const answer = await page.goto('/en/admin/login');
  expect(await answer?.text()).not.toContain('Discount codes'); // what the admin contains is not told to strangers
  await page.getByLabel('Email').fill('mona@example.test');
  await page.getByLabel('Password').fill('not the right one');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByLabel('Password')).toHaveAccessibleDescription('Email or password is not right.');
  await expect(page.getByLabel('Password')).toBeFocused(); // so that a screen reader says it
  await page.keyboard.type('the next try');
  await expect(page.getByLabel('Password')).toHaveValue('the next try');
  await expect(page).toHaveURL('/en/admin/login');

  // After three wrong tries within ten seconds the right password would not help either
  await expect(async () => {
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Password')).toHaveAccessibleDescription(/^Too many tries/, { timeout: 500 });
  }).toPass();
});

test('when the connection is lost, signing in and asking for a link say so, and keep what was typed', async ({
  page,
}) => {
  await page.route('**/api/auth/**', (route) => route.abort());
  for (const [address, last] of [
    ['/en/admin/login', 'Password'],
    ['/en/admin/forgot', 'Email'],
  ] as const) {
    await page.goto(address);
    await page.getByLabel('Email').fill('mona@example.test');
    if (last === 'Password') await page.getByLabel(last).fill('a long password');
    await page.keyboard.press('Enter');
    await expect(page.getByLabel(last)).toHaveAccessibleDescription(/^That did not work/);
    await expect(page.getByLabel('Email')).toHaveValue('mona@example.test');
  }
});

test('whoever signs in sees their own pages, and after signing out nothing any more', async ({ page }) => {
  const person = await account(`signs-out-${test.info().project.name}`, 'staff');
  await page.setExtraHTTPHeaders(anotherAddress());

  await page.goto('/en/admin/items'); // not signed in: the sign-in comes first
  await expect(page).toHaveURL('/en/admin/login');
  await page.getByLabel('Email').fill(person.email);
  await page.getByLabel('Password').fill(person.password);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/en/admin/orders');
  await expect(title(page)).toBeFocused();
  await page.goto('/en/admin/login'); // already inside
  await expect(page).toHaveURL('/en/admin/orders');
  const pages = await adminPages(page);
  await expect(pages).toHaveText([/^Orders/, 'Stock', 'Settings']);
  await pages.last().click();
  await expect(page).toHaveURL('/en/admin/settings/me');

  // Without an answer nobody is signed out, and it does not look like it
  await page.route('**/api/auth/sign-out', (route) => route.abort());
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.locator('.toast')).toContainText('That did not work');
  await expect(page).toHaveURL('/en/admin/settings/me');
  await page.unroute('**/api/auth/sign-out');

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/en/admin/login');
  await page.goBack();
  await expect(page).toHaveURL('/en/admin/login');
});

test('a forgotten password: the same answer for everybody, and a link that no longer works says so', async ({
  page,
}) => {
  await page.setExtraHTTPHeaders(anotherAddress());
  await page.goto('/en/admin/login');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page).toHaveURL('/en/admin/forgot'); // both pages have a field for the email
  await page.getByLabel('Email').fill('nobody@example.test');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main').getByRole('status')).toHaveText(
    'If this email belongs to the team, the link is on its way.',
  );
  await page.getByRole('link', { name: 'Back to sign-in' }).click();
  await expect(page).toHaveURL('/en/admin/login');
  await page.getByRole('main').getByRole('link', { name: 'عربي' }).click();
  await expect(page).toHaveURL('/ar/admin/login');

  await page.goto('/en/admin/reset?token=used-already');
  await expect(page).toHaveURL('/en/admin/reset'); // the secret does not stay in the history
  await page.getByLabel('Password').fill('a-long-password');
  await page.keyboard.press('Enter');
  await expect(page.getByText('This link was used already')).toBeVisible();
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page).toHaveURL('/en/admin/forgot');
  await page.goBack(); // the page follows the address
  await expect(page).toHaveURL('/en/admin/reset');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Choose a password');
  await page.reload(); // phones do that by themselves
  await expect(page.getByText('Open the link in your email once more.')).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the password does not get into the address either', async ({ page }) => {
    await page.goto('/en/admin/login');
    await page.getByLabel('Email').fill('mona@example.test');
    await page.getByLabel('Password').fill('not the right one');
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Password')).toHaveValue('');
    expect(page.url()).not.toContain('password');
  });
});
