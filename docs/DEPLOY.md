# Run, deploy and install

[← README](../README.md)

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
