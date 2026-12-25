import { test } from '@playwright/test';
import { addItem, createList, openApp } from './helpers';

// Captures screenshots for manual review (test-output/). Not an assertion test.
test('capture UI screenshots', async ({ page }, info) => {
  await openApp(page);
  await page.getByTestId('start-month').screenshot({ path: `test-output/${info.project.name}-start.png` });
  await page.getByTestId('start-month').getByRole('button').nth(0).click(); // seed items
  await addItem(page, { ur: 'دال', en: 'Lentils', unit: 'kg', required: '2', atHome: '0.5', price: '320' });
  await addItem(page, { ur: 'سرف', en: 'Surf', category: 'cleaning', unit: 'packet', required: '3', atHome: '1' });
  await page.screenshot({ path: `test-output/${info.project.name}-list-ur.png` });
  await page.getByTestId('view-all').click();
  await page.screenshot({ path: `test-output/${info.project.name}-all-ur.png`, fullPage: true });
  await page.getByTestId('lang-switch').getByRole('button', { name: 'English' }).click();
  await page.getByTestId('view-toBuy').click();
  await page.screenshot({ path: `test-output/${info.project.name}-list-en.png` });
  await page.getByTestId('lang-switch').getByRole('button', { name: 'اردو' }).click();
  await page.getByTestId('add-item').click();
  await page.screenshot({ path: `test-output/${info.project.name}-form-ur.png` });
  await page.keyboard.press('Escape');
  await createList(page, 'simple', 'آج کے کام');
  await page.screenshot({ path: `test-output/${info.project.name}-simple-empty-ur.png` });
  for (const t of ['بجلی کا بل جمع کرانا', 'درزی سے کپڑے لانا', 'Call school']) {
    await page.getByTestId('simple-input').fill(t);
    await page.getByTestId('simple-add').click();
  }
  await page.getByTestId('simple-row').filter({ hasText: 'درزی' }).locator('.item-main').click();
  await page.fill('#s-note', 'رسید ساتھ لے جانی ہے');
  await page.screenshot({ path: `test-output/${info.project.name}-simple-form-ur.png` });
  await page.getByTestId('simple-form').locator('button[type=submit]').click();
  await page.getByTestId('simple-row').filter({ hasText: 'Call school' }).locator('.tick').click();
  await page.locator('.toast').waitFor({ state: 'hidden' });
  await page.screenshot({ path: `test-output/${info.project.name}-simple-ur.png`, fullPage: true });
  await page.getByTestId('nav-home').click();
  await page.screenshot({ path: `test-output/${info.project.name}-home-ur.png` });
  await page.getByTestId('new-list').click();
  await page.screenshot({ path: `test-output/${info.project.name}-new-list-ur.png` });
  await page.keyboard.press('Escape');
  await page.getByTestId('lang-switch').getByRole('button', { name: 'English' }).click();
  await page.screenshot({ path: `test-output/${info.project.name}-home-en.png` });
  await page.getByTestId('lang-switch').getByRole('button', { name: 'اردو' }).click();
  await page.getByTestId('nav-settings').click();
  await page.screenshot({ path: `test-output/${info.project.name}-settings-ur.png`, fullPage: true });
});
