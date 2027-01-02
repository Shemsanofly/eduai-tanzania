import { expect, test, type Page } from '@playwright/test';

/** Checks on the seeded demonstration school. They read, and change nothing but a language preference. */
const signIn = async (page: Page, who: string, password = 'Elimu2026!') => {
  await page.goto('/login');
  await page.locator('input[type=email]').fill(`${who}@eduai.example`);
  await page.locator('input[type=password]').fill(password);
  await page.locator('form button[type=submit]').click();
};

test('the landing page has every section, live prices and a working tutor example', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('AI suggests. Your teacher decides.');
  for (const title of ['One platform for the whole school', 'Students know what to study next', 'Teachers start from a draft and keep control', 'Parents hear early, not at the end of term', 'Ask in the language you think in', 'One price for the whole school', 'Questions schools ask']) await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText('TZS 450,000')).toBeVisible();
  await page.getByRole('button', { name: 'Why are maize leaves green?' }).click();
  await expect(page.getByText(/chlorophyll/)).toBeVisible();
});

test('the language switches everywhere and is remembered with the account', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Kiswahili' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('AI hupendekeza. Mwalimu wako huamua.');
  await expect(page.locator('html')).toHaveAttribute('lang', 'sw');
  await signIn(page, 'student12');
  await page.waitForURL('**/app');
  await page.getByRole('button', { name: 'Kiswahili' }).click();
  await expect(page.getByRole('link', { name: 'Kozi', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Kozi', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('link', { name: 'Courses', exact: true })).toBeVisible();
});

test('a wrong password is refused, and private pages ask for sign-in first', async ({ page }) => {
  await page.goto('/app/courses');
  await expect(page).toHaveURL(/\/login$/);
  for (const path of ['/register?as=student', '/login']) {
    await page.goto(path);
    const field = page.getByLabel('Password', { exact: true });
    await field.fill('Elimu2026!');
    await expect(field).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(field).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(field).toHaveAttribute('type', 'password');
  }
  await page.goto('/app/courses');
  await signIn(page, 'student', 'not-the-password');
  await expect(page.getByRole('alert')).toBeVisible();
  await signIn(page, 'student');
  await expect(page).toHaveURL(/\/app/);
  await page.goto('/app/users');
  await expect(page.getByRole('heading', { name: 'This page does not exist' })).toBeVisible();
  await page.goto('/app');
  await page.getByRole('button', { name: /Asha Juma/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  // At once, as somebody in a hurry does: the sign-out must not depend on the page staying open.
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.post('/api/auth/refresh')).status()).toBe(401);
});

test('the next person at the same computer starts on their own dashboard, and the tab is named after the page', async ({ page }) => {
  await signIn(page, 'parent2');
  await page.waitForURL('**/app');
  await page.goto('/app/children');
  await expect(page).toHaveTitle(/ \| EduAI Tanzania$/);
  await page.locator('header button[aria-haspopup=menu]').last().click();
  await page.getByRole('menuitem').last().click();
  await expect(page).toHaveURL(/\/login$/);
  await page.locator('input[type=email]').fill('teacher2@eduai.example');
  await page.locator('input[type=password]').fill('Elimu2026!');
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Joseph');
});

const pages: Record<string, string[]> = {
  student: ['/app', '/app/courses', '/app/progress', '/app/recommendations', '/app/tutor', '/app/reports', '/app/profile'],
  teacher: ['/app', '/app/courses', '/app/studio', '/app/reviews', '/app/reviews?tab=alerts', '/app/messages'],
  parent: ['/app', '/app/children', '/app/messages', '/app/notifications'],
  admin: ['/app', '/app/users', '/app/courses', '/app/reports', '/app/subscription', '/app/school', '/app/activity'],
  platform: ['/app', '/app/schools'],
};
for (const [who, paths] of Object.entries(pages)) {
  test(`every ${who} page loads without errors and fits a phone`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    page.on('response', (response) => response.status() >= 400 && !response.url().includes('/auth/refresh') && problems.push(`${response.status()} ${response.url()}`));
    await page.setViewportSize({ width: 360, height: 740 });
    await signIn(page, who);
    await page.waitForURL('**/app');
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${path} is wider than the screen`).toBeLessThanOrEqual(0);
    }
    expect(problems.filter((p) => !p.includes('401'))).toEqual([]);
  });
}
