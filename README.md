# ابتسامتي | Ebtisamaty — Storehouse MVP

مجمع ابتسامتي لطب الأسنان · Ebtisamaty Dental Complex

A clickable, frontend-only demo of a dental clinic's central storehouse. It answers one question for the
clinic owner: **who takes which materials and equipment, and what does it cost?**

- Arabic by default (RTL), with English (LTR); light and dark themes; works on phones and desktops.
- Installable as an app (PWA) and usable offline once loaded.
- Branding: logos in `public/brand/` (full logo, wordmark, icon — each with a white variant for dark
  surfaces) and four brand palettes in `app/assets/css/main.css`: steel `#2C5F94` (primary),
  lagoon `#35ADA8` (accent), mist `#82B3B6` and navy `#00305A` (sidebar, dark login, app theme colour).
  PWA icons are generated from `public/brand/logo-icon.svg` at build time.
- All data is mock data stored in the browser. There is no backend yet. The code is laid out so an
  ASP.NET Core API can replace the mock layer without touching the pages.

Stack: Nuxt 4 (SPA) · Nuxt UI 4 / Tailwind 4 · Pinia (persisted to localStorage) · @nuxtjs/i18n ·
vue-chartjs · @vite-pwa/nuxt.

---

## Run locally

Requirements: **Node 24+** and **pnpm** (npm/yarn are not supported; the lockfile is pnpm's).

```bash
pnpm install
pnpm dev          # http://localhost:3050
```

| Command          | What it does                                                         |
| ---------------- | -------------------------------------------------------------------- |
| `pnpm dev`       | Dev server on port 3050 (the service worker is off in dev).         |
| `pnpm typecheck` | `nuxi typecheck` (vue-tsc). Run it from the repo root.               |
| `pnpm generate`  | Static build into `.output/public`, including the PWA service worker. |
| `pnpm preview`   | Serves the production build on port 3050.                           |

Nuxt DevTools are opt-in: `NUXT_DEVTOOLS=true pnpm dev`.

## Deploy (static hosting)

`pnpm generate` produces a plain static site in `.output/public`. No server runtime is needed.

Because the app is a single-page app, unknown paths such as `/items/<id>` must be served the app
shell (`index.html` / `200.html`) with status 200.

**Cloudflare Workers** (configured in `wrangler.jsonc`)

- Connect the GitHub repo: *Workers & Pages → Create → Import a repository*.
- Project name: `ebtisamaty-storehouse` (must match `name` in `wrangler.jsonc`).
- Build command: `pnpm run generate`
- Deploy command: `npx wrangler deploy`
- Node and pnpm versions come from `.node-version` and `packageManager` in `package.json`.
- `wrangler.jsonc` serves `.output/public` as static assets with the single-page-app fallback.
- From your own machine instead: `pnpm run deploy` (asks you to log in to Cloudflare the first time).

**Netlify** (configured in `netlify.toml`): connect the repo; build command, publish directory,
Node version and the SPA fallback are read from that file.

**Link preview and custom domain:** links shared on WhatsApp, Telegram and similar apps show
`public/og-image.png` with the clinic name. The preview tags need the site's full address, which
defaults to the `workers.dev` address. After moving to your own domain, set the build environment
variable `SITE_URL` (for example `https://store.ebtisamaty.sa`) and redeploy. The site is marked
`noindex` because it holds demo data; remove that meta tag in `nuxt.config.ts` when it goes live
with real data.

**Any other static host:** serve `.output/public` and rewrite unknown paths to `/200.html` with status 200.

After the first deploy, open a deep link directly (for example a request or item detail page) and
reload it to confirm the fallback works.

HTTPS is required for installing the app and for the service worker (`localhost` is exempt).

## Install as an app (PWA)

- **Android (Chrome / Edge):** open the site → menu → *Install app* / *Add to Home screen*.
- **iPhone / iPad (Safari):** Share → *Add to Home Screen*.
- **Desktop (Chrome / Edge):** the install icon in the address bar.

The app opens full-screen. After the first visit it works offline: every page, icon and font is
precached, and the data already lives in the browser. A new deploy updates the app automatically on
the next visit.

## Printable documents

- **Issue slip** (إذن صرف مواد): on an issued request (storekeeper and dentist), and in the toast
  after a direct issue. It has signature lines for the receiver and the issuer.
- **Purchase order** (أمر شراء): the *Print / PDF* button on any order (owner and storekeeper).
  It shows subtotal, VAT and total, and has signature lines. Orders not yet approved carry a
  "Not approved" watermark.

Both are A4 and bilingual, and print in the current language. To send one as a file, choose
*Save as PDF* in the print dialog. The clinic's address, phone, VAT and CR numbers on the letterhead
come from `app/utils/clinic.ts`. Blank fields are left off, so fill them in before the demo.

## Notifications

The bell in the page header lists what needs the signed-in user's attention. The red badge counts
what they haven't read.

| Role | What shows up |
|---|---|
| Storekeeper | New requests from dentists; purchase orders the owner approved (ready to send) or rejected; plus the shared alerts below |
| Owner | Purchase orders waiting for approval; plus the shared alerts below |
| Both | Items out of stock or below minimum, expired lots still on the shelf, lots expiring within 30 days, overdue equipment |
| Dentist | Their requests approved, issued or rejected (last 7 days), and equipment they hold past its return date |

Each entry opens the page where you act on it, and is then marked as read. *Mark all as read* clears
the badge. An alert such as low stock comes back as unread when the affected items change. The list
refreshes on every page, every minute, and whenever it is opened. Read state is kept per user on the
device. With the real API, `GET /api/notifications` and the read state move to the server.

## Demo data

- Demo data loads on the first visit. It is generated from a fixed seed, so every reset gives the same
  clinic. Dates are relative to the day of the reset, so "expires in 12 days" and "overdue" stay true.
- **Settings → Reset demo data** (also in the user menu) restores the original state. Use it before each
  demo.
- Data is per browser. Two devices do not share data until the real API exists.
- Item photos are stored in the browser's IndexedDB (localStorage is too small for images). Items
  without a photo show their category's illustration from `public/illustrations/`. A reset removes
  uploaded photos too.

The clinic in the demo:

- 12 dentists across 8 specialties, the owner (Dr. Khalid Al-Otaibi) and the storekeeper (Fahad Al-Harbi).
- About 80 catalogue items in 10 categories, plus about 15 tracked equipment units (handpieces, curing
  lights, scalers, …).
- 5 Saudi suppliers.
- About 90 days of history: purchase orders, receipts, issues, returns, adjustments and write-offs.

## Roles

There are no passwords. The login page signs in as a role, and **user menu → Switch role** changes it
at any time.

| Role            | Home         | Can do                                                                                             |
| --------------- | ------------ | -------------------------------------------------------------------------------------------------- |
| **Storekeeper** | `/dashboard` | Issue requests (FEFO lots), direct issue, returns, equipment check-out/in, adjustments and write-offs, items (add, edit, photos) and equipment units, suppliers, purchase orders and receiving. |
| **Owner**       | `/dashboard` | Approves purchase orders above **SAR 5,000 before VAT**. Sees reports, the dentist comparison and the movements log. Staff pages are read-only. |
| **Dentist**     | `/my/request`| Requests materials, tracks their requests, sees the equipment they hold and their own consumption. |

Every page declares the roles that may open it. Every service re-checks the role and rejects anything
else with a 403, just as the API will.

## 12-minute demo script

1. **Storekeeper → Dashboard.** Point out the pending requests, low-stock items, lots expiring within
   30 days, one expired lot still on the shelf, and one overdue handpiece.
2. **Requests → Dr. Turki's request → Approve & issue.** Lots are suggested *first-expiry-first-out*;
   *Choose lots* lets the storekeeper override. Over-issuing is blocked.
3. **Equipment → the overdue handpiece → Check in** with a condition (for example "needs
   sterilization"). The unit status follows the condition.
4. **Adjustments → Expired lots on the shelf → Write off.** Stock is never edited directly. Every change
   is a movement with a reason.
5. **Purchase orders → New → Add low-stock items** → submit. Over SAR 5,000 it waits for the owner;
   under that it is approved immediately.
6. **Switch role → Owner → Approvals.** Approve or reject the waiting order.
7. **Owner dashboard → "Needs your attention".** Dr. Turki uses about 2.5× more composite than the other
   general dentists. Open **Reports → Dentist comparison** to see him against the clinic, with the
   median line.
8. **Reports.** Consumption by dentist and month, waste, stock value and purchasing, each with CSV export.
9. **Switch role → a dentist** (on a phone, or a narrow window). Show *New request* (frequent items
   first), *My requests* with its status timeline, *My equipment* and *My consumption*.
10. **Items → New item.** Take a photo with the phone camera, pick a category (the SKU is suggested),
    save. For equipment, add its units on the item page; the next asset tag is suggested.
11. **Settings.** Switch Arabic/English, Western or Arabic-Indic digits, and light/dark theme.

## Architecture

```
app/
├─ types/          Domain types written as the future API's DTOs and commands
├─ services/       The ONLY data access layer (one file per API area)
├─ mocks/          The mock backend: persisted Pinia "database", ledger maths, seed generator
├─ stores/         UI state only: session (current user) and settings (locale, digits)
├─ composables/    Formatting (Intl), lookups, permissions, toasts, confirm dialogs
├─ components/     app shell, common widgets, charts, and one folder per feature
├─ pages/          Routes; each declares definePageMeta({ roles })
└─ middleware/     Login redirect and role guard
i18n/locales/      ar.json, en.json — every UI string
```

Rules the code follows:

- **Pages and components never import `app/mocks/`.** They call services only, through
  `useAsyncData(...)`, and refresh after a change.
- **Stock is never stored.** On-hand quantity and value are always the sum of the `StockMovement`
  ledger, per item and per lot. Each movement keeps the unit cost at that moment, so consumption and
  waste reports stay accurate after prices change.
- Services return plain copies of the data and throw `ApiError(status, code)`, where `code` is an i18n
  key, so error messages are already translated.

### Swapping in the ASP.NET Core API

Each service method is documented with the endpoint it stands for:

```ts
// app/services/items.service.ts — today
/** GET /api/items?search=&categoryId=&type=&stockLevel= */
getItems(query: ItemQuery = {}): Promise<ItemListDto[]> {
  return simulate(() => /* read the mock DB */)
}

// later — same signature, so no page changes
getItems(query: ItemQuery = {}): Promise<ItemListDto[]> {
  return $fetch('/api/items', { query })
}
```

To make the switch:

1. Replace each method body with a `$fetch` call.
2. Map HTTP errors to `ApiError` in one `$fetch` interceptor.
3. Delete `app/mocks/`.

The DTOs in `app/types/` are the contract to implement on the .NET side.

| Service      | Covers                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------- |
| `auth`       | Login options, sign in/out, current user, demo reset                                     |
| `items`      | Catalogue with on-hand, stock level, value and nearest expiry; create/edit/delete; photo upload; categories; lots |
| `stock`      | Movements and the movements log, adjustments, lot write-off                               |
| `issues`     | Requests (create, cancel, approve, issue, reject), FEFO suggestions, direct issue, returns |
| `equipment`  | Units (add/edit/delete), check-out/check-in, status changes, loan history                 |
| `media`      | Turns image URLs into displayable ones (mock: IndexedDB blobs; API: plain https URLs)     |
| `suppliers`  | CRUD                                                                                      |
| `purchasing` | Purchase orders (draft → approval → sent → received), goods receipts                      |
| `reports`    | Dashboards, consumption, trends, top items, dentist comparison, usage alerts, stock value, waste, purchasing, "my consumption" |

### Business rules

| Rule | Value |
| --- | --- |
| VAT | 15% |
| Owner approval required | Purchase orders above SAR 5,000 before VAT |
| Expiry windows | 30 / 60 / 90 days. Expired lots are never offered for issue. |
| Lot picking | FEFO (first expiry, first out), with manual override |
| Usage alert | A dentist is compared with peers in the same specialty (at least 2 others). The alert fires at 1.75× or more of the peer median, and only if the excess is at least 5 units. |
| Comparison outlier | z-score of 2 or more against all dentists for the chosen item or category and period. Per-working-day figures exclude Fridays. |

Constants are in `app/utils/constants.ts`. The stock rules are in `app/mocks/rules.ts` and the alert and outlier thresholds are at the top of `app/services/reports.service.ts`.
