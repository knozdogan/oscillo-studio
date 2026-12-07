import { expect, test, type Page } from '@playwright/test';
import { readdirSync } from 'node:fs';

const ROUTES = ['tune', 'chords', 'practice', 'progression', 'settings', 'mic'];

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

test('every route renders without errors', async ({ page }) => {
  const errors = collectErrors(page);
  for (const r of ROUTES) {
    await page.goto(`./#/${r}`);
    await expect(page.locator('main#main')).toBeVisible();
    await expect(page.locator('main#main')).not.toBeEmpty();
  }
  expect(errors).toEqual([]);
});

test('EN/TR switch translates the UI and persists', async ({ page }) => {
  await page.goto('./#/chords');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('button', { name: 'TR', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await expect(page.getByRole('link', { name: 'Akorlar' }).first()).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await page.keyboard.press('l');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('no request leaves the origin', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const foreign: string[] = [];
  page.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) foreign.push(u);
  });
  for (const r of ROUTES) {
    await page.goto(`./#/${r}`);
    await page.waitForLoadState('networkidle');
  }
  expect(foreign).toEqual([]);
});

test('tuner hears the fake-mic A2 as string 5 / A', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('./#/tune');
  // The engine reports "Listening" only after audioWorklet.addModule() resolved with the production chunk.
  await expect(page.getByText('Listening', { exact: true }).first()).toBeVisible({ timeout: 10_000 });
  // Only the worklet → worker path produces PCM, so a correct reading proves the production worklet runs.
  await expect(page.getByText(/String 5 · A2/).first()).toBeVisible({ timeout: 15_000 });
  expect(errors).toEqual([]);
});

test('mic access flow reaches the input check', async ({ page }) => {
  await page.goto('./#/mic');
  await page.getByRole('button', { name: 'Allow microphone' }).click();
  await expect(page.getByRole('heading', { name: 'Microphone ready' })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('meter', { name: 'Input level' })).toBeVisible();
});

test('shortcuts dialog opens with ? and closes with Escape', async ({ page }) => {
  await page.goto('./#/chords');
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('production worklet chunk is served same-origin as JavaScript', async ({ request }) => {
  const file = readdirSync('dist/assets').find((f) => /^capture\.worklet-[\w-]+\.js$/.test(f));
  expect(file).toBeTruthy();
  const res = await request.get(`assets/${file}`);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toMatch(/javascript/);
  expect(await res.text()).toContain('registerProcessor');
});
