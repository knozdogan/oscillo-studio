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

test('tuner listens when the browser cannot report the mic permission', async ({ page }) => {
  // Browsers without a "microphone" permission name make permissions.query reject ("unknown").
  await page.addInitScript(() => {
    const q = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = (d: PermissionDescriptor) => (d.name === ('microphone' as PermissionName) ? Promise.reject(new TypeError('unsupported')) : q(d));
  });
  await page.goto('./#/tune');
  await expect(page.getByText('Listening', { exact: true }).first()).toBeVisible({ timeout: 10_000 });
  expect(new URL(page.url()).hash).toBe('#/tune');
});

test('the production build carries the strict CSP', async ({ page }) => {
  await page.goto('./#/tune');
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toBe("default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'");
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

test('no WCAG 2.2 A/AA violations on any screen', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  for (const r of ROUTES) {
    await page.goto(`./#/${r}`);
    await page.waitForTimeout(400);
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const found = res.violations.map((v) => `${r}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target.join(' ')}`);
    expect(found).toEqual([]);
  }
});

test('no long main-thread tasks during an active tuner session', async ({ page }) => {
  await page.goto('./#/tune');
  await expect(page.getByText(/String 5 · A2/).first()).toBeVisible({ timeout: 15_000 });
  const longest = await page.evaluate(() => new Promise<number>((resolve) => {
    let max = 0;
    const po = new PerformanceObserver((list) => { for (const e of list.getEntries()) max = Math.max(max, e.duration); });
    po.observe({ type: 'longtask' });
    setTimeout(() => { po.disconnect(); resolve(max); }, 3000);
  }));
  expect(longest).toBeLessThanOrEqual(50);
});
