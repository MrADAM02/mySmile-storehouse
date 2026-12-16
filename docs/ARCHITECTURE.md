# Architecture

[← README](../README.md)

## Folders

```
app/
├─ types/          Domain types written as the future API's DTOs and commands
├─ services/       The ONLY data access layer (one file per API area)
├─ mocks/          The mock backend: persisted Pinia "database", ledger maths, seed generator
├─ stores/         UI state only: session (current user), settings (locale, digits), read notifications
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

## Swapping in the ASP.NET Core API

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
| `notifications` | What each role should look at (requests, approvals, stock and expiry alerts); read state stays on the client for now |
| `reports`    | Dashboards, consumption, trends, top items, dentist comparison, usage alerts, stock value, waste, purchasing, "my consumption" |

## Business rules

| Rule | Value |
| --- | --- |
| VAT | 15% |
| Owner approval required | Purchase orders above SAR 5,000 before VAT |
| Expiry windows | 30 / 60 / 90 days. Expired lots are never offered for issue. |
| Lot picking | FEFO (first expiry, first out), with manual override |
| Usage alert | A dentist is compared with peers in the same specialty (at least 2 others). The alert fires at 1.75× or more of the peer median, and only if the excess is at least 5 units. |
| Comparison outlier | z-score of 2 or more against all dentists for the chosen item or category and period. Per-working-day figures exclude Fridays. |

Constants are in `app/utils/constants.ts`. The stock rules are in `app/mocks/rules.ts` and the alert and outlier thresholds are at the top of `app/services/reports.service.ts`.

## Branding

- Logos are in `public/brand/`: full logo (tooth mark over the wordmark), wordmark, tooth mark and
  icon, each with a white variant for dark surfaces. The icon draws the tooth heavier so it still
  reads at favicon size. PWA icons are generated from `public/brand/logo-icon.svg` at build time.
- Four brand palettes are in `app/assets/css/main.css`:
  - steel `#2C5F94`, the primary colour
  - lagoon `#35ADA8`, the accent
  - mist `#82B3B6`
  - navy `#00305A`, used for the sidebar, the dark login page and the app theme colour
