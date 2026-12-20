import { expect, test, type Page } from '@playwright/test';

const ASPIRATION = 'become a confident speaker';
const BELIEF = 'people stop listening when I talk';
const HINT = 'Choose a provider and paste your API key in Settings to enable live AI.';

async function useMock(page: Page, model = 'mock') {
  await page.addInitScript((m) => {
    localStorage.setItem('byok', JSON.stringify({ provider: 'mock', apiKey: 'test', model: m }));
  }, model);
}

async function fillProfile(page: Page) {
  await page.getByLabel('Your first name').fill('Maya');
  await page.getByLabel('What are you moving toward?').fill(ASPIRATION);
  await page.getByLabel('Which belief would you like to loosen?').fill(BELIEF);
  await page.getByRole('radio', { name: /^Warm/ }).check();
}

async function generate(page: Page) {
  await fillProfile(page);
  await page.getByRole('button', { name: 'Generate session' }).click();
  await expect(page.getByTestId('script')).toBeVisible();
}

const themes = (page: Page) => page.getByTestId('theme').allTextContents();

test('submitting the form returns a segmented script that references the aspiration and tone', async ({ page }) => {
  await useMock(page);
  await page.goto('/');
  await generate(page);

  const script = page.getByTestId('script');
  for (const name of ['Grounding', 'Visualization', 'Affirmation', 'Integration']) {
    await expect(script.getByRole('heading', { name })).toBeVisible();
  }
  await expect(script).toContainText(ASPIRATION);
  await expect(script).toContainText('Maya');
  await expect(script.getByText(/pause \d+ s/).first()).toBeVisible();

  const panel = page.getByTestId('originality');
  await expect(panel).toContainText(ASPIRATION);
  await expect(panel).toContainText('Warm');
  await expect(page.getByTestId('fallback-label')).toHaveCount(0);
});

test('Generate another yields different themes and lists the ones it avoided', async ({ page }) => {
  await useMock(page);
  await page.goto('/');
  await generate(page);
  const first = await themes(page);
  const firstScript = await page.getByTestId('script').innerText();
  expect(first.length).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Generate another' }).click();
  await expect(page.getByTestId('avoided-theme')).toHaveCount(first.length);
  const second = await themes(page);
  expect(second.filter((t) => first.includes(t))).toEqual([]);
  expect((await page.getByTestId('avoided-theme').allTextContents()).sort()).toEqual([...first].sort());
  expect(await page.getByTestId('script').innerText()).not.toBe(firstScript);
});

test('with no key and no shared model, generation returns a labeled seeded script', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(HINT).first()).toBeVisible();
  await generate(page);
  await expect(page.getByTestId('fallback-label')).toContainText('Seeded fallback');
  await expect(page.getByTestId('script')).toContainText(ASPIRATION);
  await expect(page.getByTestId('script')).toContainText(BELIEF);

  // Anti-repetition holds on the fallback path too.
  const first = await themes(page);
  await page.getByRole('button', { name: 'Generate another' }).click();
  await expect(page.getByTestId('avoided-theme')).toHaveCount(first.length);
  expect((await themes(page)).filter((t) => first.includes(t))).toEqual([]);
});

test('the share link restores the same profile and script in a fresh browser', async ({ page, context, browser }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await useMock(page);
  await page.goto('/');
  await generate(page);
  const script = await page.getByTestId('script').innerText();
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByText('Link copied')).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toContain('/?s=');

  const other = await browser.newContext();
  const tab = await other.newPage();
  await tab.goto(url);
  await expect(tab.getByTestId('script')).toBeVisible();
  expect(await tab.getByTestId('script').innerText()).toBe(script);
  await expect(tab.getByLabel('Your first name')).toHaveValue('Maya');
  await expect(tab.getByLabel('What are you moving toward?')).toHaveValue(ASPIRATION);
  await expect(tab.getByLabel('Which belief would you like to loosen?')).toHaveValue(BELIEF);
  await other.close();
});

test('form and session are usable at 375px and interactive within 2 seconds', async ({ page }) => {
  await useMock(page);
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/'); // warm the dev compiler so the timing is the app's, not the bundler's
  const start = Date.now();
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(Date.now() - start).toBeLessThan(2000);
  await page.getByRole('button', { name: 'Close' }).click();

  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await generate(page);
  await expect(page.getByRole('button', { name: 'Generate another' })).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
});

test('a failing model call falls back to the seeded script and says why', async ({ page }) => {
  await useMock(page, 'mock-fail');
  await page.goto('/');
  await generate(page);
  await expect(page.getByTestId('fallback-label')).toContainText('Seeded fallback');
  await expect(page.getByTestId('notice')).toContainText('did not answer');
  await expect(page.getByTestId('script')).toContainText(ASPIRATION);
});

test('history survives a reload, so a later session still avoids earlier themes', async ({ page }) => {
  await useMock(page);
  await page.goto('/');
  await generate(page);
  const first = await themes(page);
  await expect(page.getByTestId('history-count')).toContainText('1 earlier session');
  await page.goto('/');
  await expect(page.getByTestId('script')).toHaveCount(0);
  await expect(page.getByTestId('history-count')).toContainText('1 earlier session');
  await generate(page);
  await expect(page.getByTestId('avoided-theme')).toHaveCount(first.length);
});

test('settings save and clear one key for the chosen provider', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByLabel('Anthropic API key')).toBeVisible();
  await page.getByLabel('Provider').selectOption('openai');
  await expect(page.getByLabel('Model')).toHaveValue('gpt-4o-mini');
  await page.getByLabel('OpenAI API key').fill('sk-test');
  await page.getByRole('button', { name: 'Save' }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('byok')!))).toEqual({
    provider: 'openai', apiKey: 'sk-test', model: 'gpt-4o-mini',
  });
  await expect(page.getByText(HINT)).toHaveCount(0);

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Clear key' }).click();
  expect(await page.evaluate(() => localStorage.getItem('byok'))).toBeNull();
});

test('a damaged share link explains itself and leaves the form usable', async ({ page }) => {
  await page.goto('/?s=not-a-real-session');
  await expect(page.getByText(/link is incomplete or damaged/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generate session' })).toBeEnabled();
});
