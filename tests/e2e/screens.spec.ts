import { test } from '@playwright/test';
import { addItem, openApp } from './helpers';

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
  await page.getByTestId('nav-settings').click();
  await page.screenshot({ path: `test-output/${info.project.name}-settings-ur.png`, fullPage: true });
});
