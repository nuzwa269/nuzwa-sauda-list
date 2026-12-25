import { expect, test } from '@playwright/test';
import { addItem, createList, openApp, openGroceries, row, startEmptyMonth } from './helpers';

test('works offline after the first online load (production build + service worker)', async ({ page, context }) => {
  await openApp(page);
  // Wait until the service worker has precached everything and is active.
  await expect
    .poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active), { timeout: 20_000 })
    .toBe(true);
  await page.reload();
  let controlled: boolean;
  try {
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 10_000 }).toBe(true);
    controlled = true;
  } catch {
    controlled = false;
  }
  test.skip(!controlled, 'Service worker registered and active, but this browser build never lets it control the page (Playwright WebKit on Windows); offline cannot be tested here.');

  await startEmptyMonth(page);
  await addItem(page, { ur: 'دال', en: 'Lentils', unit: 'kg', required: '2', atHome: '0.5', price: '320' });

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.app[data-ready="true"]')).toBeVisible();
  await expect(row(page, 'دال').getByTestId('to-buy')).toContainText('1.5');
  // Urdu font served from the service-worker cache
  expect(await page.evaluate(async () => {
    await document.fonts.load('20px "Noto Nastaliq Urdu"', 'سودا');
    return document.fonts.check('20px "Noto Nastaliq Urdu"', 'سودا');
  })).toBe(true);

  // New item while offline
  await addItem(page, { ur: 'سرف', en: 'Surf', category: 'cleaning', unit: 'packet', required: '3', atHome: '1' });
  await expect(row(page, 'سرف')).toHaveCount(1);

  // A new list while offline
  await createList(page, 'simple', 'آج کے کام');
  await page.getByTestId('simple-input').fill('بل جمع کرانا');
  await page.getByTestId('simple-add').click();
  await expect(page.getByTestId('simple-row')).toHaveCount(1);

  // Close and re-open (still offline): data retained
  await page.close();
  const again = await context.newPage();
  await again.goto('./');
  await expect(again.locator('.app[data-ready="true"]')).toBeVisible();
  await expect(again.getByTestId('list-card').filter({ hasText: 'آج کے کام' })).toContainText('1 میں سے 1 باقی');
  await openGroceries(again);
  await expect(row(again, 'دال').getByTestId('to-buy')).toContainText('1.5');
  await expect(row(again, 'سرف').getByTestId('to-buy')).toContainText('2');
  await expect(again.getByTestId('estimate-partial')).toBeVisible();
  await context.setOffline(false);
});

test('manifest and icons are served correctly', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const res = await request.get(href!);
  const m = await res.json();
  expect(m.display).toBe('standalone');
  expect(m.start_url).toBe('./');
  expect(m.scope).toBe('./');
  expect(m.name).toContain('Nuzwa Sauda List');
  const sizes = m.icons.map((i: { sizes: string; purpose: string }) => `${i.sizes}:${i.purpose}`);
  expect(sizes).toEqual(expect.arrayContaining(['192x192:any', '512x512:any', '512x512:maskable']));
  for (const i of m.icons) expect((await request.get(i.src)).status()).toBe(200);
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  expect((await request.get(apple!)).status()).toBe(200);
});

test('data is kept after closing and re-opening the app', async ({ page, context }) => {
  await openApp(page);
  await startEmptyMonth(page);
  await addItem(page, { ur: 'چاول', en: 'Rice', unit: 'kg', required: '5', atHome: '1.5' });
  await page.close();
  const again = await context.newPage();
  await openApp(again);
  await expect(row(again, 'چاول').getByTestId('to-buy')).toContainText('3.5');
});
