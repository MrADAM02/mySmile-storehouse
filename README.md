# ابتسامتي | mySmile — Storehouse MVP

Clickable, frontend-only demo of a dental-clinic storehouse (mock data in the browser).
Nuxt 4 · Nuxt UI 4 · Pinia · @nuxtjs/i18n (Arabic default, English) · PWA.

## Run

```bash
pnpm install
pnpm dev          # http://localhost:3050
pnpm typecheck    # nuxi typecheck
pnpm generate     # static site → .output/public (deploy to Cloudflare Pages / Netlify)
```

Nuxt DevTools are opt-in: `NUXT_DEVTOOLS=true pnpm dev`.

## Architecture (short)

- `app/types/` — domain types shaped as future API DTOs.
- `app/services/*.service.ts` — the **only** data access layer, shaped like REST endpoints
  (simulated 200–400 ms latency). Swap each body for `$fetch('/api/…')` when the ASP.NET Core API exists.
- `app/mocks/` — the mock backend: persisted Pinia "database", ledger math, deterministic seed generator.
  Not auto-imported; only services use it.
- Stock is never stored: it is always derived from the `StockMovement` ledger.

Demo data loads on first visit; **Settings → Reset demo data** (or the user menu) regenerates it relative to today.
