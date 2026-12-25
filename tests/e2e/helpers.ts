import { expect, type Page } from '@playwright/test';

export interface NewItem {
  ur?: string;
  en?: string;
  category?: 'ration' | 'cleaning' | 'personal' | 'other';
  unit?: 'kg' | 'litre' | 'piece' | 'packet';
  required: string;
  atHome?: string;
  price?: string;
}

/** Opens the app on its home page («My lists»). */
export async function openHome(page: Page) {
  await page.goto('./');
  await expect(page.locator('.app[data-ready="true"]')).toBeVisible();
}

/** From any page: opens the main grocery list, on the current month. */
export async function openGroceries(page: Page) {
  await page.getByTestId('nav-home').click();
  await page.locator('[data-list-id="main"]').click();
  await expect(page.getByTestId('month-title')).toBeVisible();
}

/** Opens the app and then the main grocery list. */
export async function openApp(page: Page) {
  await openHome(page);
  await openGroceries(page);
}

export async function createList(page: Page, type: 'simple' | 'sauda' | 'accounts', name: string) {
  await page.getByTestId('nav-home').click();
  await page.getByTestId('new-list').click();
  await page.getByTestId(`type-${type}`).click();
  await page.fill('#l-name', name);
  await page.getByTestId('list-form').locator('button[type=submit]').click();
  await expect(page.getByTestId('list-title')).toHaveText(name);
}

export async function startEmptyMonth(page: Page) {
  const start = page.getByTestId('start-month');
  await expect(start).toBeVisible();
  await start.getByRole('button').last().click(); // "start empty" is the last option
  await expect(page.getByTestId('estimate')).toBeVisible();
}

export async function fillItemForm(page: Page, o: NewItem) {
  if (o.ur !== undefined) await page.fill('#f-name-ur', o.ur);
  if (o.en !== undefined) await page.fill('#f-name-en', o.en);
  if (o.category) await page.selectOption('#f-cat', o.category);
  if (o.unit) await page.selectOption('#f-unit', o.unit);
  await page.fill('#f-required', o.required);
  if (o.atHome !== undefined) await page.fill('#f-athome', o.atHome);
  if (o.price !== undefined) await page.fill('#f-price', o.price);
}

export async function addItem(page: Page, o: NewItem) {
  await page.getByTestId('add-item').click();
  const form = page.getByTestId('item-form');
  await expect(form).toBeVisible();
  await fillItemForm(page, o);
  await form.locator('button[type=submit]').click();
  await expect(form).toBeHidden();
}

export function row(page: Page, text: string) {
  return page.getByTestId('item-row').filter({ hasText: text });
}

export function backupJson(months: { id: string; items: Record<string, unknown>[] }[]) {
  return JSON.stringify({
    app: 'nuzwa-sauda-list',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    months: months.map((m) => ({ ...m, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' })),
  });
}

/** 70 items across categories, mixed Urdu/English names, some with prices. */
export function longMonth(id: string) {
  const names: [string, string][] = [
    ['آٹا', 'Flour'], ['چاول باسمتی', 'Basmati rice'], ['دال ماش', 'Urad daal'], ['دال چنا', 'Chana daal'], ['چینی', 'Sugar'],
    ['کوکنگ آئل', 'Cooking oil'], ['گھی', 'Ghee'], ['چائے کی پتی', 'Tea leaves'], ['نمک', 'Salt'], ['لال مرچ', 'Red chilli'],
  ];
  const cats = ['ration', 'cleaning', 'personal', 'other'] as const;
  const units = ['kg', 'litre', 'piece', 'packet'] as const;
  const items = Array.from({ length: 70 }, (_, i) => {
    const [ur, en] = names[i % names.length];
    const unit = units[i % 4];
    const dec = unit === 'kg' || unit === 'litre';
    return {
      id: `long-${i}`,
      nameUr: i % 7 === 3 ? '' : `${ur} ${i + 1}`,
      nameEn: i % 5 === 2 && i % 7 !== 3 ? '' : `${en} ${i + 1}`,
      category: cats[i % 4],
      unit,
      required: dec ? 2.5 : 3,
      atHome: dec ? 0.5 : 1,
      price: i % 3 === 0 ? null : 120 + i,
      purchased: i % 9 === 0,
    };
  });
  return { id, items };
}

export async function addEntry(page: Page, o: { kind?: 'in' | 'out'; amount: string; text?: string; date?: string }) {
  await page.getByTestId('add-entry').click();
  const form = page.getByTestId('entry-form');
  if (o.kind) await form.getByTestId(`kind-${o.kind}`).click();
  await page.fill('#e-amount', o.amount);
  if (o.text !== undefined) await page.fill('#e-text', o.text);
  if (o.date) await page.fill('#e-date', o.date);
  await form.locator('button[type=submit]').click();
  await expect(form).toBeHidden();
}
