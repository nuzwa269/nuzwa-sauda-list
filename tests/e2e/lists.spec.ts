import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { addItem, createList, openApp, openGroceries, openHome, row, startEmptyMonth } from './helpers';

const simpleRow = (page: Page, text: string) => page.getByTestId('simple-row').filter({ hasText: text });
const card = (page: Page, text: string) => page.getByTestId('list-card').filter({ hasText: text });

async function addSimple(page: Page, ...texts: string[]) {
  for (const t of texts) {
    await page.getByTestId('simple-input').fill(t);
    await page.getByTestId('simple-input').press('Enter');
    await expect(simpleRow(page, t)).toHaveCount(1);
  }
}

test('data entered in the previous app version moves into the grocery list', async ({ page }) => {
  // Build a version 1 database on the same origin, before the new app has run.
  await page.goto('./icons/favicon.svg');
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('nuzwa-sauda-list', 1);
      open.onupgradeneeded = () => {
        open.result.createObjectStore('months', { keyPath: 'id' });
        open.result.createObjectStore('settings');
      };
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const item = { id: 'a', nameUr: 'دال', nameEn: 'Lentils', category: 'ration', unit: 'kg', required: 2, atHome: 0.5, price: 320, purchased: false };
        const tx = open.result.transaction('months', 'readwrite');
        for (const id of ['2026-11', '2026-12']) tx.objectStore('months').put({ id, items: [item], createdAt: 'x', updatedAt: 'x' });
        tx.oncomplete = () => {
          open.result.close();
          resolve();
        };
      };
    });
  });
  await page.clock.setFixedTime(new Date('2026-12-25T10:00:00'));
  await openHome(page);
  await expect(page.getByTestId('list-card')).toHaveCount(1);
  await expect(card(page, 'سودا')).toContainText('1 اشیا خریدنی ہیں');
  await openGroceries(page);
  await expect(row(page, 'دال').getByTestId('to-buy')).toContainText('1.5');
  await expect(page.getByTestId('estimate-value')).toContainText('480.00');
  await page.getByTestId('open-months').click();
  await page.getByTestId('open-2026-11').click();
  await expect(row(page, 'دال')).toHaveCount(1);
});

test('simple list: add, tick, note, delete with undo, untick all; kept after reload', async ({ page }) => {
  await openHome(page);
  await createList(page, 'simple', 'آج کے کام');
  await expect(page.getByTestId('empty')).toBeVisible();
  await page.getByTestId('simple-input').fill('   ');
  await page.getByTestId('simple-add').click();
  await expect(page.getByTestId('simple-row')).toHaveCount(0); // blank text adds nothing
  await addSimple(page, 'بل جمع کرانا', 'دوائی لینا', 'Call school');

  await simpleRow(page, 'دوائی').locator('.tick').click();
  await expect(page.getByTestId('simple-done').getByTestId('simple-row')).toHaveCount(1);
  await expect(page.getByTestId('simple-pending').getByTestId('simple-row')).toHaveCount(2);

  await simpleRow(page, 'بل').locator('.item-main').click();
  await page.fill('#s-note', 'بجلی کا');
  await page.getByTestId('simple-form').locator('button[type=submit]').click();
  await expect(simpleRow(page, 'بل')).toContainText('بجلی کا');

  await simpleRow(page, 'بل').locator('.item-main').click();
  await page.getByTestId('simple-form').getByRole('button', { name: 'حذف کریں' }).click();
  await expect(simpleRow(page, 'بل')).toHaveCount(0);
  await page.getByRole('button', { name: /Undo/ }).click();
  await expect(page.getByTestId('simple-row').first()).toContainText('بجلی کا');

  await page.reload(); // stays on the same list
  await expect(page.getByTestId('list-title')).toHaveText('آج کے کام');
  await expect(page.getByTestId('simple-row')).toHaveCount(3);
  await expect(simpleRow(page, 'دوائی').locator('input')).toBeChecked();

  await page.getByRole('button', { name: 'سب نشان ہٹائیں' }).click();
  await expect(page.getByTestId('simple-done')).toHaveCount(0);
  await page.getByTestId('nav-home').click();
  await expect(card(page, 'آج کے کام')).toContainText('3 میں سے 3 باقی');
});

test('several grocery lists keep separate items for the same month', async ({ page }) => {
  await openApp(page);
  await startEmptyMonth(page);
  await addItem(page, { ur: 'دال', unit: 'kg', required: '2' });
  await createList(page, 'sauda', 'شادی کا سودا');
  await startEmptyMonth(page);
  await addItem(page, { ur: 'چاول', unit: 'kg', required: '20' });
  await expect(row(page, 'دال')).toHaveCount(0);
  await openGroceries(page);
  await expect(row(page, 'دال')).toHaveCount(1);
  await expect(row(page, 'چاول')).toHaveCount(0);
});

test('rename a list; delete asks first, removes only that list, and can be undone', async ({ page }) => {
  await openApp(page);
  await startEmptyMonth(page);
  await addItem(page, { ur: 'دال', unit: 'kg', required: '2' });
  await createList(page, 'simple', 'سفر');
  await addSimple(page, 'پاسپورٹ');

  await page.getByTestId('edit-list').click();
  await page.fill('#l-name', '');
  await page.getByTestId('list-form').locator('button[type=submit]').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.fill('#l-name', 'عمرے کا سفر');
  await page.getByTestId('list-form').locator('button[type=submit]').click();
  await expect(page.getByTestId('list-title')).toHaveText('عمرے کا سفر');

  await page.getByTestId('edit-list').click();
  await page.getByTestId('list-form').getByRole('button', { name: 'لسٹ حذف کریں' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'منسوخ' }).click();
  await expect(page.getByTestId('list-title')).toHaveText('عمرے کا سفر'); // cancelled
  await page.getByTestId('edit-list').click();
  await page.getByTestId('list-form').getByRole('button', { name: 'لسٹ حذف کریں' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'ہاں، حذف کریں' }).click();
  await expect(page.getByTestId('list-card')).toHaveCount(1);
  await page.getByRole('button', { name: /Undo/ }).click();
  await card(page, 'عمرے کا سفر').click();
  await expect(simpleRow(page, 'پاسپورٹ')).toHaveCount(1);
  await openGroceries(page);
  await expect(row(page, 'دال')).toHaveCount(1);
});

test('the Back button returns from a list to the home page', async ({ page }) => {
  await openHome(page);
  await createList(page, 'simple', 'سفر');
  await page.goBack();
  await expect(page.getByTestId('new-list')).toBeVisible();
  await expect(page.getByTestId('list-card')).toHaveCount(2);
});

test('simple list PDF, print layout, and backup of all lists', async ({ page }, info) => {
  await openHome(page);
  await createList(page, 'simple', 'آج کے کام');
  const longNote = 'یہ ایک لمبا نوٹ ہے جو ایک سطر میں نہیں آتا اور اسے کاٹے بغیر کئی سطروں میں لکھا جانا چاہیے۔ '.repeat(3).trim();
  await addSimple(page, 'بل جمع کرانا', 'Call school');
  await simpleRow(page, 'بل').locator('.item-main').click();
  await page.fill('#s-note', longNote);
  await page.getByTestId('simple-form').locator('button[type=submit]').click();
  await simpleRow(page, 'Call school').locator('.tick').click();

  await expect(page.getByRole('radio').first()).toBeChecked();
  await expect(page.getByTestId('print-root').locator('tbody tr')).toHaveCount(1); // only what is left
  await page.getByRole('radio').nth(1).check();
  await expect(page.getByTestId('print-root').locator('tbody tr')).toHaveCount(2);
  await page.getByTestId('pdf-button').click();
  let dl = page.waitForEvent('download');
  await page.getByTestId('pdf-save').click();
  let d = await dl;
  expect(d.suggestedFilename()).toMatch(/^آج-کے-کام-\d{4}-\d{2}-\d{2}\.pdf$/);
  const file = `test-output/${info.project.name}-simple.pdf`;
  await d.saveAs(file);
  expect(readFileSync(file).toString('latin1').startsWith('%PDF-1.4')).toBe(true);
  await page.getByRole('dialog').getByRole('button', { name: 'بند کریں' }).click();

  // Backup, delete the list, restore: it is back.
  await page.getByTestId('nav-settings').click();
  dl = page.waitForEvent('download');
  await page.getByTestId('backup-export').click();
  d = await dl;
  const backup = `test-output/${info.project.name}-backup.json`;
  await d.saveAs(backup);
  await page.getByTestId('nav-home').click();
  await card(page, 'آج کے کام').click();
  await page.getByTestId('edit-list').click();
  await page.getByTestId('list-form').getByRole('button', { name: 'لسٹ حذف کریں' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'ہاں، حذف کریں' }).click();
  await expect(page.getByTestId('list-card')).toHaveCount(1);
  await page.getByTestId('nav-settings').click();
  await page.getByTestId('backup-file').setInputFiles(backup);
  await expect(page.getByRole('dialog')).toContainText('2 لسٹیں');
  await page.getByRole('dialog').getByRole('button', { name: 'ہاں، بحال کریں' }).click();
  await page.getByTestId('nav-home').click();
  await card(page, 'آج کے کام').click();
  await expect(simpleRow(page, 'بل')).toContainText('یہ ایک لمبا نوٹ');
});
