// Renders the PNG icons from the SVG artwork using Playwright's Chromium.
// Usage: npm run icons
import { writeFileSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { iconSvg } from './icon.mjs';

const out = new URL('../public/icons/', import.meta.url);
mkdirSync(out, { recursive: true });

const targets = [
  ['icon-192.png', 'circle', 192],
  ['icon-512.png', 'circle', 512],
  ['icon-maskable-512.png', 'maskable', 512],
  ['apple-touch-icon-180.png', 'apple', 180],
];

writeFileSync(new URL('favicon.svg', out), iconSvg({ variant: 'circle', size: 64 }));

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, variant, size] of targets) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${iconSvg({ variant, size })}</body></html>`,
  );
  const png = await page.locator('svg').screenshot({ omitBackground: true });
  writeFileSync(new URL(file, out), png);
  console.log('wrote', file);
}
await browser.close();
