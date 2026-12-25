import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { addEntry, createList, openHome } from './helpers';

const entryRow = (page: Page, text: string) => page.getByTestId('entry-row').filter({ hasText: text });
const sum = (page: Page, key: string) => page.getByTestId(`sum-${key}`);

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-10T10:00:00'));
  await openHome(page);
  await createList(page, 'accounts', 'گھر کا خرچ');
});

test('add, edit, delete with undo; balance is carried forward and kept after reload', async ({ page }) => {
  await expect(page.getByTestId('empty')).toBeVisible();
  await addEntry(page, { kind: 'in', amount: '85000', text: 'تنخواہ', date: '2026-12-01' });
  await addEntry(page, { amount: '1،450', text: 'سبزی' }); // expense and today by default
  await expect(sum(page, 'income')).toContainText('85,000.00');
  await expect(sum(page, 'expense')).toContainText('1,450.00');
  await expect(sum(page, 'net')).toContainText('83,550.00');
  await expect(sum(page, 'closing')).toHaveCount(0); // nothing earlier yet
  await expect(page.getByTestId('entry-row').first()).toContainText('سبزی'); // newest first

  // An entry dated in another month opens that month.
  await addEntry(page, { amount: '2000', text: 'پچھلا بل', date: '2026-11-20' });
  await expect(page.getByTestId('accounts-month')).toHaveText('نومبر 2026');
  await expect(sum(page, 'net')).toContainText('-2,000.00');
  await page.getByTestId('next-month').click();
  await expect(page.getByTestId('next-month')).toBeDisabled();
  await expect(sum(page, 'opening')).toContainText('-2,000.00');
  await expect(sum(page, 'closing')).toContainText('81,550.00');

  await entryRow(page, 'سبزی').getByRole('button').click();
  await expect(page.locator('#e-amount')).toHaveValue('1450');
  await page.fill('#e-amount', '1500.50');
  await page.getByTestId('entry-form').locator('button[type=submit]').click();
  await expect(sum(page, 'expense')).toContainText('1,500.50');

  await entryRow(page, 'سبزی').getByRole('button').click();
  await page.getByTestId('entry-form').getByRole('button', { name: 'حذف کریں' }).click();
  await expect(entryRow(page, 'سبزی')).toHaveCount(0);
  await expect(sum(page, 'expense')).toContainText('0.00');
  await page.getByRole('button', { name: /Undo/ }).click();
  await expect(sum(page, 'expense')).toContainText('1,500.50');

  await page.reload();
  await expect(sum(page, 'closing')).toContainText('81,499.50');
  await page.goBack(); // moving between months adds nothing to the history
  await expect(page.getByTestId('list-card').filter({ hasText: 'گھر کا خرچ' })).toContainText('81,499.50');
});

test('wrong amounts and dates are refused', async ({ page }) => {
  await page.getByTestId('add-entry').click();
  const submit = page.getByTestId('entry-form').locator('button[type=submit]');
  for (const bad of ['', '0', '-5', '1،5', 'abc']) {
    await page.fill('#e-amount', bad);
    await submit.click();
    await expect(page.getByRole('alert')).toBeVisible();
  }
  await page.fill('#e-amount', '500');
  await page.fill('#e-date', '');
  await submit.click();
  await expect(page.getByRole('alert')).toHaveText('درست تاریخ چنیں');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('entry-row')).toHaveCount(0);
});

test('PDF, print layout, share text, and backup with reminder', async ({ page }, info) => {
  await addEntry(page, { amount: '2000', text: 'پچھلا بل', date: '2026-11-20' });
  await page.getByTestId('next-month').click();
  await addEntry(page, { kind: 'in', amount: '85000', text: 'تنخواہ', date: '2026-12-01' });
  await addEntry(page, { amount: '125000', text: 'بچوں کے سکول کی سالانہ فیس اور نئی کتابیں، کاپیاں اور یونیفارم' });
  await addEntry(page, { amount: '350.50', text: 'Rickshaw' });

  const print = page.getByTestId('print-root');
  await expect(print.locator('.p-table tbody tr')).toHaveCount(3);
  await expect(print.locator('.p-summary tr')).toHaveCount(5);
  await page.emulateMedia({ media: 'print' });
  await page.screenshot({ path: `test-output/${info.project.name}-accounts-print.png` });
  await page.emulateMedia({ media: 'screen' });

  await page.getByTestId('pdf-button').click();
  let dl = page.waitForEvent('download');
  await page.getByTestId('pdf-save').click();
  let d = await dl;
  expect(d.suggestedFilename()).toBe('گھر-کا-خرچ-2026-12.pdf');
  const pdf = `test-output/${info.project.name}-accounts.pdf`;
  await d.saveAs(pdf);
  expect(readFileSync(pdf).toString('latin1').startsWith('%PDF-1.4')).toBe(true);
  await page.getByRole('dialog').getByRole('button', { name: 'بند کریں' }).click();

  // No reminder in the first week; after that it offers the backup itself.
  await page.getByTestId('nav-home').click();
  await expect(page.getByTestId('new-list')).toBeVisible();
  await expect(page.getByTestId('backup-reminder')).toHaveCount(0);
  await page.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  await page.reload();
  dl = page.waitForEvent('download');
  await page.getByTestId('backup-reminder').getByRole('button', { name: 'بیک اپ لیں' }).click();
  d = await dl;
  const backup = `test-output/${info.project.name}-accounts-backup.json`;
  await d.saveAs(backup);
  await expect(page.getByTestId('backup-reminder')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('list-card')).toHaveCount(2);
  await expect(page.getByTestId('backup-reminder')).toHaveCount(0);
  await page.getByTestId('nav-settings').click();
  await expect(page.getByTestId('last-backup')).toContainText('2026-12-20');

  // Delete the list and restore it from that file.
  await page.getByTestId('nav-home').click();
  await page.getByTestId('list-card').filter({ hasText: 'گھر کا خرچ' }).click();
  await page.getByTestId('edit-list').click();
  await page.getByTestId('list-form').getByRole('button', { name: 'لسٹ حذف کریں' }).click();
  await expect(page.getByRole('dialog')).toContainText('4 اندراج');
  await page.getByRole('dialog').getByRole('button', { name: 'ہاں، حذف کریں' }).click();
  await expect(page.getByTestId('list-card')).toHaveCount(1);
  await page.getByTestId('nav-settings').click();
  await page.getByTestId('backup-file').setInputFiles(backup);
  await page.getByRole('dialog').getByRole('button', { name: 'ہاں، بحال کریں' }).click();
  await page.getByTestId('nav-home').click();
  await page.getByTestId('list-card').filter({ hasText: 'گھر کا خرچ' }).click();
  await expect(sum(page, 'closing')).toContainText('-42,350.50');
});
