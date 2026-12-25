import { expect, test } from '@playwright/test';
import { addItem, openApp, row, startEmptyMonth } from './helpers';

test('opens in Urdu RTL with the current month', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByTestId('start-month')).toBeVisible();
});

test('quantity, price and estimate examples', async ({ page }) => {
  await openApp(page);
  await startEmptyMonth(page);

  // 2 kg − 0.5 kg = 1.5 kg; Rs 320 per kg -> Rs 480
  await addItem(page, { ur: 'دال', en: 'Lentils', unit: 'kg', required: '2', atHome: '0.5', price: '320' });
  await expect(row(page, 'دال').getByTestId('to-buy')).toContainText('1.5');
  await expect(row(page, 'دال').getByTestId('line-amount')).toContainText('480.00');
  await expect(page.getByTestId('estimate-value')).toContainText('480.00');

  // 3 packets − 1 packet = 2 packets
  await addItem(page, { ur: 'سرف', en: 'Surf', category: 'cleaning', unit: 'packet', required: '3', atHome: '1' });
  await expect(row(page, 'سرف').getByTestId('to-buy')).toContainText('2');
  // empty price -> partial estimate, amount unchanged
  await expect(page.getByTestId('estimate-partial')).toBeVisible();
  await expect(page.getByTestId('estimate-partial')).toContainText('1');
  await expect(page.getByTestId('estimate-value')).toContainText('480.00');

  // 2 pieces − 3 pieces = 0: in All, not in To buy
  await addItem(page, { ur: 'صابن', en: 'Soap', category: 'cleaning', unit: 'piece', required: '2', atHome: '3', price: '90' });
  await expect(row(page, 'صابن')).toHaveCount(0);
  await page.getByTestId('view-all').click();
  await expect(row(page, 'صابن').getByTestId('to-buy')).toContainText('0');
  await expect(page.getByTestId('estimate-value')).toContainText('480.00');

  // marking bought does not change the estimate (a real tap: scrolls the row clear of the bottom bar)
  await row(page, 'دال').locator('.tick').click();
  await expect(row(page, 'دال').locator('input[type=checkbox]')).toBeChecked();
  await expect(page.getByTestId('estimate-value')).toContainText('480.00');
  await page.getByTestId('view-bought').click();
  await expect(row(page, 'دال')).toHaveCount(1);
});

test('1.5 packets and negatives are rejected', async ({ page }) => {
  await openApp(page);
  await startEmptyMonth(page);
  await page.getByTestId('add-item').click();
  await page.fill('#f-name-ur', 'چائے');
  await page.selectOption('#f-unit', 'packet');
  await page.fill('#f-required', '1.5');
  await page.getByTestId('item-form').locator('button[type=submit]').click();
  await expect(page.getByRole('alert')).toContainText('پورا نمبر');
  await page.fill('#f-required', '-2');
  await page.getByTestId('item-form').locator('button[type=submit]').click();
  await expect(page.getByRole('alert')).toContainText('منفی');
  await page.fill('#f-required', '2');
  await page.getByTestId('item-form').locator('button[type=submit]').click();
  await expect(page.getByTestId('item-form')).toBeHidden();
  await expect(row(page, 'چائے')).toHaveCount(1);
});

test('changing the unit asks and resets quantities and price', async ({ page }) => {
  await openApp(page);
  await startEmptyMonth(page);
  await addItem(page, { ur: 'چینی', unit: 'kg', required: '2.5', atHome: '1', price: '150' });
  await row(page, 'چینی').locator('.item-main').click();
  await page.selectOption('#f-unit', 'packet');
  const dlg = page.getByRole('dialog', { name: 'اکائی بدلیں؟' });
  await expect(dlg).toBeVisible();
  await dlg.getByRole('button', { name: /ری سیٹ/ }).click();
  await expect(page.locator('#f-unit')).toHaveValue('packet');
  await expect(page.locator('#f-required')).toHaveValue('');
  await expect(page.locator('#f-price')).toHaveValue('');
  // cancelling keeps the old unit
  await page.fill('#f-required', '2');
  await page.selectOption('#f-unit', 'kg');
  await page.getByRole('dialog', { name: 'اکائی بدلیں؟' }).getByRole('button', { name: 'منسوخ' }).click();
  await expect(page.locator('#f-unit')).toHaveValue('packet');
  await expect(page.locator('#f-required')).toHaveValue('2');
});

test('Urdu ↔ English switch keeps data and sets lang/dir', async ({ page }) => {
  await openApp(page);
  await startEmptyMonth(page);
  await addItem(page, { ur: 'دال', en: 'Lentils', unit: 'kg', required: '2', atHome: '0.5', price: '320' });
  await addItem(page, { ur: 'پان', unit: 'piece', required: '4' }); // Urdu name only
  await page.getByTestId('lang-switch').getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(row(page, 'Lentils').getByTestId('to-buy')).toContainText('1.5 kg');
  await expect(row(page, 'پان')).toHaveCount(1); // falls back to the original name
  await expect(page.getByTestId('estimate-value')).toContainText('Rs 480.00');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en'); // choice is remembered
  await page.getByTestId('lang-switch').getByRole('button', { name: 'اردو' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(row(page, 'دال').getByTestId('to-buy')).toContainText('1.5');
  await expect(page.getByTestId('estimate-value')).toContainText('480.00');
});

test('delete and undo', async ({ page }) => {
  await openApp(page);
  await startEmptyMonth(page);
  await addItem(page, { ur: 'آٹا', unit: 'kg', required: '10' });
  await addItem(page, { ur: 'چاول', unit: 'kg', required: '5' });
  await row(page, 'آٹا').locator('.item-main').click();
  await page.getByTestId('item-form').getByRole('button', { name: 'حذف کریں' }).click();
  await expect(row(page, 'آٹا')).toHaveCount(0);
  await page.getByRole('button', { name: /Undo/ }).click();
  await expect(row(page, 'آٹا')).toHaveCount(1);
  await expect(page.getByTestId('item-row').first()).toContainText('آٹا'); // restored at the same position
  await page.reload();
  await expect(row(page, 'آٹا')).toHaveCount(1);
});

test('new month copy keeps the old list unchanged; existing list is never overwritten', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-15T10:00:00'));
  await openApp(page);
  await startEmptyMonth(page);
  await addItem(page, { ur: 'دال', unit: 'kg', required: '2', atHome: '0.5', price: '320' });
  await page.getByTestId('view-all').click();
  await row(page, 'دال').locator('.tick').click();
  await expect(page.getByTestId('month-title')).toContainText('نومبر 2026');

  await page.clock.setFixedTime(new Date('2026-12-02T10:00:00'));
  await page.reload();
  await expect(page.getByTestId('month-title')).toContainText('دسمبر 2026');
  await page.getByTestId('start-month').getByRole('button', { name: /نومبر 2026/ }).click();
  await page.getByTestId('view-all').click();
  const dec = row(page, 'دال');
  await expect(dec.getByTestId('to-buy')).toContainText('2'); // at-home reset to 0
  await expect(dec.locator('input[type=checkbox]')).not.toBeChecked();
  await expect(dec.getByTestId('line-amount')).toHaveCount(0); // price reset
  await expect(page.getByTestId('estimate-value')).toContainText('قیمتیں درج نہیں');

  // old list unchanged
  await page.getByTestId('open-months').click();
  await page.getByTestId('open-2026-11').click();
  await page.getByTestId('view-all').click();
  await expect(row(page, 'دال').getByTestId('to-buy')).toContainText('1.5');
  await expect(row(page, 'دال').getByTestId('line-amount')).toContainText('480.00');
  await expect(row(page, 'دال').locator('input[type=checkbox]')).toBeChecked();

  // creating December again is refused
  await page.getByTestId('open-months').click();
  await page.fill('#nm-month', '2026-12');
  await expect(page.locator('.card .error')).toBeVisible();
  await expect(page.getByRole('button', { name: 'بنائیں' })).toBeDisabled();
});

test('packet size small/large is saved and shown; no "to buy" label on rows', async ({ page }) => {
  await openApp(page);
  await startEmptyMonth(page);
  await page.getByTestId('add-item').click();
  const form = page.getByTestId('item-form');
  await expect(form.getByTestId('pack-size')).toHaveCount(0); // kg by default: no size option
  await page.fill('#f-name-ur', 'سرف');
  await page.selectOption('#f-unit', 'packet');
  await expect(form.getByTestId('pack-size')).toBeVisible();
  await form.getByTestId('pack-size').getByText('بڑا').click();
  await expect(form.locator('label[for=f-price]')).toContainText('پیکٹ (بڑا)');
  await page.fill('#f-required', '2');
  await form.locator('button[type=submit]').click();
  await expect(form).toBeHidden();
  const r = row(page, 'سرف').getByTestId('to-buy');
  await expect(r).toHaveText(/^\s*2 پیکٹ \(بڑا\)\s*$/);
  await expect(r).not.toContainText('خریدنا');
  // switch to small
  await row(page, 'سرف').locator('.item-main').click();
  await form.getByTestId('pack-size').getByText('چھوٹا').click();
  await form.locator('button[type=submit]').click();
  await expect(r).toContainText('پیکٹ (چھوٹا)');
  await expect(page.getByText('صرف خریدنے والی اشیا', { exact: true })).toBeVisible();
});
