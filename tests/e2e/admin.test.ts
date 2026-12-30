import { expect, type Locator, type Page, test } from '@playwright/test';
import { account, anotherAddress, stateOf, visitor } from './team';

// The sample page: a table of four clients, two notes, and a button that counts as a change
const SAMPLE = '/en/style/admin';
/** Where its links lead somebody who is not signed in */
const AWAY = '/en/admin/login';
const pages = (page: Page) => page.getByRole('navigation', { name: 'Pages of the admin' }).getByRole('link');
const bar = (page: Page) => page.locator('.bar');
const note = (page: Page) => page.getByLabel('For the kitchen');
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const question = (page: Page) => page.getByRole('dialog', { name: 'Leave without saving?' });

test('the owner sees seven pages, staff two, and the number of new orders is plain text', async ({ page }) => {
  await page.goto(`${SAMPLE}?orders=100`);
  await expect(pages(page)).toHaveText([
    'Dashboard',
    'Orders100',
    'Clients',
    'Stock',
    'Chocolates',
    'Discount codes',
    'Settings',
  ]);
  await page.goto(`${SAMPLE}?role=staff&orders=0`);
  await expect(pages(page)).toHaveText(['Orders', 'Stock']);
});

test('the page one is on is marked and in sight, in both directions', async ({ page }) => {
  for (const language of ['en', 'ar']) {
    await page.goto(`/${language}/style/admin?page=settings/anything`);
    const current = page.locator('.sidebar [aria-current=page]');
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
  await pages(page).last().click();
  await expect(question(page).getByRole('button', { name: 'Stay here' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(question(page)).toHaveCount(0);
  await expect(note(page)).toHaveValue('No nuts');

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(question(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(SAMPLE);

  // "Leave" holds for one click: this row leads back to the same page, and the note is still there
  await page.getByRole('link', { name: 'Layla Haddad' }).click();
  await question(page).getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL(/client=0$/);
  await expect(note(page)).toHaveValue('No nuts');

  await pages(page).last().click();
  await question(page).getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL(AWAY);
});

test('one question is enough, also when the whole document changes', async ({ page }) => {
  let asked = 0;
  page.on('dialog', (dialog) => {
    asked += 1;
    return dialog.accept();
  });
  await page.goto(SAMPLE);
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
  await pages(page)
    .last()
    .click({ modifiers: ['ControlOrMeta'] });
  await (await opened).close();
  await expect(question(page)).toHaveCount(0);

  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await pages(page).last().click();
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
    await expect(page.getByLabel(last)).toHaveAccessibleDescription(/^Something went wrong/);
    await expect(page.getByLabel('Email')).toHaveValue('mona@example.test');
  }
});

test('whoever signs in sees their own pages, and after signing out nothing any more', async ({
  page,
  playwright,
  baseURL,
}) => {
  const owner = await visitor(playwright.request, baseURL, stateOf('owner'));
  const person = await account(owner, `signs-out-${test.info().project.name}`, 'staff');
  await page.setExtraHTTPHeaders(anotherAddress());

  await page.goto('/en/admin/items'); // not signed in: the sign-in comes first
  await expect(page).toHaveURL('/en/admin/login');
  await page.getByLabel('Email').fill(person.email);
  await page.getByLabel('Password').fill(person.password);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/en/admin/orders');
  await expect(title(page)).toBeFocused();
  await expect(pages(page)).toHaveText([/^Orders/, 'Stock']);
  await page.goto('/en/admin/login'); // already inside
  await expect(page).toHaveURL('/en/admin/orders');

  // Without an answer nobody is signed out, and it does not look like it
  await page.route('**/api/auth/sign-out', (route) => route.abort());
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.locator('.toast')).toContainText('Something went wrong');
  await expect(page).toHaveURL('/en/admin/orders');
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
  await expect(page.getByLabel('Password')).toHaveAccessibleDescription(/This link no longer works/);
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page).toHaveURL('/en/admin/forgot');
  await page.goBack(); // the page follows the address
  await expect(page).toHaveURL('/en/admin/reset');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Choose a password');
  await page.goto('/en/admin/reset');
  await expect(page).toHaveURL('/en/admin/forgot');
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
