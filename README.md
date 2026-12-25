# سودا لسٹ | Nuzwa Sauda List

A mobile-first, offline-capable, bilingual (Urdu / English) PWA for household lists.

- **My lists**: the home page holds any number of lists, each with its own name.
  - *Groceries* (سودا): one list per month, with quantities, optional prices and an estimate.
  - *Simple list* (سادہ لسٹ): a checklist with a name, an optional note and a tick for each item.
  - *Accounts* (حساب کتاب): dated income and expense entries, monthly totals, and a balance carried forward from earlier months.
- React 19 + TypeScript 6.0 + Vite 8, plain CSS.
- Data stays on the phone (IndexedDB, versioned schema). No login, server, analytics or API key.
- Service worker (vite-plugin-pwa / Workbox): after the first online load the app, its assets and the Noto Nastaliq Urdu font work offline.
- PDFs are made on the device. Each A4 page is drawn on a canvas, so the browser joins the Urdu letters, and a small writer (`src/pdf/pdfWriter.ts`) produces the `.pdf`.
  The text in the PDF is an image, so it cannot be selected or searched.
- Print uses its own A4 stylesheet (`@media print`): no app buttons, the table header repeats on every page, and rows are never cut.

## Requirements

- Node.js 20.19+ or 22.12+ (tested on Node 24)
- npm (lockfile: `package-lock.json`)

## Run locally

```bash
npm ci                 # dependencies install
npm run dev            # development server → http://localhost:5173
npm run build          # typecheck + production build → dist/
npm run preview        # serve the production build → http://localhost:4173
```

## Tests

```bash
npm run typecheck      # tsc
npm run lint           # eslint
npm test               # vitest unit tests (calc, validation, copy month, backup, PDF writer, IndexedDB)
npx playwright install chromium webkit   # first time only
npm run build && npm run test:e2e        # Playwright: Pixel 7 (Chromium) + iPhone 14 (WebKit) viewports
npm run check          # everything above, in order
```

The e2e tests run against the **production build** (`vite preview`) and include an offline test:
first online load → service worker takes control → network switched off → reload, add an item,
close and re-open → data is still there. PDF files, print-preview PDFs/PNGs and UI screenshots from
the tests are written to `test-output/` for manual review.

> Note: Playwright's WebKit is a desktop build of WebKit with an iPhone viewport. It is not iOS Safari.
> Install, home-screen icon and real-device behaviour must be checked on actual phones (see below).

Icons: `npm run icons` regenerates `public/icons/*.png` from `scripts/icon.mjs` (green circle, cream basket with a tick, no text).

## HTTPS static hosting (step by step): Netlify Drop

The app is a static site (`dist/`). Install on a phone requires **HTTPS**. Any static host works
(Netlify, Cloudflare Pages, GitHub Pages, Vercel). The build uses relative paths, so it works at a domain root or in a sub-folder.

1. `npm ci && npm run build`. This creates the `dist/` folder.
2. Open https://app.netlify.com/drop in a browser and sign in (free account).
3. Drag the **`dist` folder** onto the page.
4. Netlify gives you an `https://<random-name>.netlify.app` link. Open it once on each phone **while online**.
5. For updates: build again and drag the new `dist` onto the same site (Site → Deploys → drag & drop).
   The app shows «نیا ورژن دستیاب ہے» with an Update button. Your data stays in IndexedDB and is not lost.

Alternative: GitHub Pages. Push the repo, build, and publish `dist/` with the official
"Deploy static content to Pages" workflow. Because `base: './'` is set, the sub-path `/<repo>/` works.

## Install on a phone and offline smoke test

### Android (Chrome)
1. Open the HTTPS link in Chrome. Wait for «ایپ اب انٹرنیٹ کے بغیر بھی چلے گی» (offline ready).
2. Tap «ایپ انسٹال کریں» (in-app banner or Settings), or Chrome menu ⋮ → *Install app* / *Add to Home screen*.
3. Check: the home-screen icon is the green circle with a cream basket and tick; it opens full-screen (no address bar).
4. Offline test: turn on Airplane mode → open the app from the icon → the list opens → add an item → close the app
   (swipe away) → open again → the item is still there. Make a PDF and press Print while offline.
5. Turn Airplane mode off.

### iPhone (Safari)
1. Open the HTTPS link in **Safari** (not an in-app browser). Wait a few seconds online.
2. Share button → **Add to Home Screen** → keep **Open as Web App** on → **Add**.
3. Check the icon (180px apple-touch-icon) and that it opens without Safari's address bar.
4. Offline test: Airplane mode → open from the icon → list opens → add an item → close → re-open → item is still there.
   Make a PDF ("فائل محفوظ کریں" or "شیئر کریں" → Save to Files) and test Print (system print dialog).
5. Note: iOS can delete website data for web apps that are not opened for a long time.
   Download a JSON backup from Settings from time to time.

The name under the home-screen icon is set when the app is installed. Switching Urdu / English inside the app does not rename it.

## Data and backup

- IndexedDB database `nuzwa-sauda-list` (version 2): stores `lists`, `listMonths` (key `[listId, YYYY-MM]`) and `settings` (language).
  Version 1 had a single `months` store; the upgrade moves its records into the main grocery list.
  Future schema changes bump the version and migrate in `src/lib/db.ts`. Data is never dropped.
- Settings → *Backup*: JSON export / import. Import validates the whole file first. An invalid file changes nothing.
  A valid one asks for confirmation before it replaces all data. Backups made by version 1 of the app can still be restored.
- Backup files use schema version 3 (accounts). Versions 1 and 2 can still be restored.
- When accounts exist, the home page reminds the user to back up: a week after the list is created, then every 30 days if the accounts have changed.
- There is **no automatic sync between phones** in version 1. Use the backup file to move data.

## Calculation rules

- To buy = max(required − at home, 0). Quantities are computed in exact thousandths of a unit.
- kg / litre allow up to 3 decimals; piece / packet allow whole numbers only. Max 9999. Negative or invalid input is rejected.
- Changing an item's unit asks for confirmation and clears its quantities and price. They are not reinterpreted in the new unit.
- Line amount = to-buy × price per unit, rounded half-up to the nearest paisa (Rs 0.01). Totals add up the rounded lines.
- The monthly estimate counts only lines that have a price and a positive to-buy quantity. An empty price is never treated as 0.
  If some prices are missing, the app shows «جزوی تخمینہ» and how many items have no price. If no prices are entered, it shows «قیمتیں درج نہیں».
- Accounts: amounts are stored as whole paisa. Month balance = income − expenses; total balance = month balance + everything before that month.
  A comma is accepted only between digit groups (`1,500` or `1،500`), so it is never read as a decimal point.
- Marking an item as bought does not change the estimate.

## Project layout

```
src/lib/        types, quantity parsing, money/estimate calc, months & copy, lists, hash routes, i18n strings,
                IndexedDB, backup validation, share text, export model (shared by PDF + print)
src/pdf/        canvas page renderer + pagination, minimal PDF writer
src/components/ UI (my lists, grocery month, simple list, accounts, forms, estimate, share, PDF/print panel, months, settings)
tests/unit/     vitest
tests/e2e/      Playwright (core flows, multiple lists and data upgrade, accounts, PDF/print/backup, offline/manifest, screenshots)
```

`npm audit` reports moderate advisories in `glob`/`minimatch`. They come from `workbox-build`, which runs only at build time, and do not reach the shipped app.
