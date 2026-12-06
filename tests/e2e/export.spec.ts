import { expect, test, type Page } from '@playwright/test';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { backupJson, longMonth, openApp, row } from './helpers';

const OUT = 'test-output';
mkdirSync(OUT, { recursive: true });

async function restore(page: Page, json: string) {
  await page.getByTestId('nav-settings').click();
  await page.getByTestId('backup-file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(json) });
}

async function seedLongList(page: Page) {
  await page.clock.setFixedTime(new Date('2026-12-06T10:00:00'));
  await openApp(page);
  await restore(page, backupJson([longMonth('2026-12')]));
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('70');
  await dlg.getByRole('button', { name: 'ہاں، بحال کریں' }).click();
  await page.getByTestId('nav-list').click();
  await expect(page.getByTestId('item-row').first()).toBeVisible();
}

function pdfInfo(buf: Buffer) {
  const text = buf.toString('latin1');
  const count = Math.max(0, ...[...text.matchAll(/\/Count (\d+)/g)].map((m) => Number(m[1])));
  return { isPdf: text.startsWith('%PDF-'), count, hasEof: text.trimEnd().endsWith('%%EOF') };
}

for (const lang of ['ur', 'en'] as const) {
  test(`multi-page PDF download (${lang})`, async ({ page }, info) => {
    await seedLongList(page);
    if (lang === 'en') await page.getByTestId('lang-switch').getByRole('button', { name: 'English' }).click();

    // Default selection: only items to buy, prices off
    await expect(page.getByRole('radio').first()).toBeChecked();
    await expect(page.getByRole('checkbox', { name: lang === 'ur' ? 'قیمتیں شامل کریں' : 'Include prices' })).not.toBeChecked();

    // 1) to-buy, no prices
    await page.getByTestId('pdf-button').click();
    let dl = page.waitForEvent('download');
    await page.getByTestId('pdf-save').click();
    let d = await dl;
    expect(d.suggestedFilename()).toBe(`sauda-list-2026-12-to-buy-${lang}.pdf`);
    let file = `${OUT}/${info.project.name}-${lang}-tobuy.pdf`;
    await d.saveAs(file);
    let pi = pdfInfo(readFileSync(file));
    expect(pi.isPdf && pi.hasEof).toBe(true);
    expect(pi.count).toBeGreaterThanOrEqual(1);
    await page.getByRole('dialog').getByRole('button', { name: lang === 'ur' ? 'بند کریں' : 'Close' }).click();

    // 2) full list with prices -> several pages
    await page.getByRole('radio').nth(1).check();
    await page.getByRole('checkbox', { name: lang === 'ur' ? 'قیمتیں شامل کریں' : 'Include prices' }).check();
    await page.getByTestId('pdf-button').click();
    dl = page.waitForEvent('download');
    await page.getByTestId('pdf-save').click();
    d = await dl;
    file = `${OUT}/${info.project.name}-${lang}-full-prices.pdf`;
    await d.saveAs(file);
    pi = pdfInfo(readFileSync(file));
    expect(pi.isPdf && pi.hasEof).toBe(true);
    expect(pi.count).toBeGreaterThanOrEqual(3);
  });

  test(`print layout (${lang})`, async ({ page, browserName }, info) => {
    await seedLongList(page);
    if (lang === 'en') await page.getByTestId('lang-switch').getByRole('button', { name: 'English' }).click();
    await page.getByRole('radio').nth(1).check();
    await page.getByRole('checkbox', { name: lang === 'ur' ? 'قیمتیں شامل کریں' : 'Include prices' }).check();

    // Print button opens the system print dialog (stubbed here so the test can observe it)
    await page.evaluate(() => {
      (window as unknown as { __printed: number }).__printed = 0;
      window.print = () => {
        (window as unknown as { __printed: number }).__printed++;
      };
    });
    await page.getByTestId('print-button').click();
    expect(await page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.app')).toBeHidden(); // app buttons are not printed
    const root = page.getByTestId('print-root');
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('dir', lang === 'ur' ? 'rtl' : 'ltr');
    await expect(root.locator('thead th')).toHaveCount(8);
    await expect(root.locator('tbody tr:not(.p-section)')).toHaveCount(70);
    await expect(root.locator('.p-total')).toContainText(lang === 'ur' ? 'جزوی تخمینہ' : 'Partial estimate');
    const vp = page.viewportSize();
    await page.setViewportSize({ width: 794, height: 1123 }); // A4 width at 96 dpi
    await page.screenshot({ path: `${OUT}/${info.project.name}-${lang}-print-preview.png`, clip: { x: 0, y: 0, width: 794, height: 1123 } });
    if (vp) await page.setViewportSize(vp);
    if (browserName === 'chromium') {
      // Chromium's print-to-PDF uses the same print CSS as the print preview.
      const pdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true });
      writeFileSync(`${OUT}/${info.project.name}-${lang}-print-preview.pdf`, pdf);
      expect(pdfInfo(pdf).count).toBeGreaterThanOrEqual(3);
    }
    await page.emulateMedia({ media: 'screen' });
  });
}

test('invalid backup does not change data; valid restore asks first', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-06T10:00:00'));
  await openApp(page);
  await page.getByTestId('start-month').getByRole('button').last().click();
  await page.getByTestId('add-item').click();
  await page.fill('#f-name-ur', 'دال');
  await page.fill('#f-required', '2');
  await page.getByTestId('item-form').locator('button[type=submit]').click();

  await restore(page, '{"app":"nuzwa-sauda-list","schemaVersion":1,"months":[{"id":"2026-12","items":[{"id":"x"}]}]}');
  await expect(page.getByRole('status')).toContainText('درست بیک اپ نہیں');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByTestId('nav-list').click();
  await expect(row(page, 'دال')).toHaveCount(1);

  // cancelling a valid restore keeps data
  await restore(page, backupJson([longMonth('2026-12')]));
  await page.getByRole('dialog').getByRole('button', { name: 'منسوخ' }).click();
  await page.getByTestId('nav-list').click();
  await expect(row(page, 'دال')).toHaveCount(1);
  await expect(page.getByTestId('item-row')).toHaveCount(1);
});
