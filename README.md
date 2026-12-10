# ابتسامتي | Ebtisamaty — Clinic Storehouse

مجمع ابتسامتي لطب الأسنان · Ebtisamaty Dental Complex

A storehouse app for a dental clinic. It answers the owner's question: **who takes which materials and
equipment, and what does it cost?**

**Live demo:** <https://ebtisamaty-storehouse.ahmadon212.workers.dev>. There's no password: choose a
role on the login page.

![Storekeeper dashboard with the notification bell open (Arabic)](docs/screenshots/2-storekeeper-dashboard.png)

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/1-login.png" alt="Login: choose a role"><br><sub>Login: choose a role</sub></td>
    <td width="50%"><img src="docs/screenshots/3-owner-reports.png" alt="Owner reports, English, dark theme"><br><sub>Owner reports (English, dark)</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/4-dentist-phone.png" alt="Dentist requesting materials on a phone" width="260"><br><sub>Dentist requesting materials on a phone</sub></td>
    <td><img src="docs/screenshots/5-purchase-order.png" alt="Printable purchase order"><br><sub>Purchase order, ready to print or save as PDF</sub></td>
  </tr>
</table>

## What it does

| Role | Main tasks |
|---|---|
| **Storekeeper** | Issue materials against dentists' requests (first-expiry-first-out lots), direct issues and returns, equipment check-out and check-in, stock adjustments and write-offs, items with photos, suppliers, purchase orders and receiving |
| **Owner** | Approve purchase orders above SAR 5,000 before VAT; consumption, waste, stock-value and purchasing reports; comparison between dentists; usage alerts |
| **Dentist** | Request materials, track requests, see the equipment they hold and their own consumption |

Also included:
- Arabic (right-to-left) and English; light and dark themes.
- Works on phones and desktops. Can be installed as an app and keeps working offline.
- A notification bell for each role.
- A printable issue slip and purchase order.
- CSV export on every report.

## Run locally

Needs **Node 24+** and **pnpm**.

```bash
pnpm install
pnpm dev          # http://localhost:3050
pnpm typecheck    # type checks
pnpm generate     # static build into .output/public
```

It deploys as a plain static site. Cloudflare Workers builds and publishes every push to `main`.
Setup for Cloudflare, Netlify and other hosts is in [docs/DEPLOY.md](docs/DEPLOY.md).

## Demo data

- All data is demo data and is kept in the browser; there's no backend yet. Each browser has its own copy.
- Use **Settings → Reset demo data** before each demo to restore the starting clinic: 12 dentists,
  about 80 items, 15 equipment units, 5 suppliers and 90 days of history.
- The clinic details printed on documents are set in `app/utils/clinic.ts`.

A step-by-step demo script is in [docs/DEMO.md](docs/DEMO.md).

## How it's built

Nuxt 4 (single-page app), Nuxt UI 4 / Tailwind 4, Pinia, @nuxtjs/i18n, vue-chartjs and @vite-pwa/nuxt.

Pages read and write data only through `app/services/`. Today that layer is a mock backend in the
browser. Each method notes the API endpoint it stands for, so an ASP.NET Core API can replace it
without changing the pages. Details are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Documentation

| File | Contents |
|---|---|
| [docs/DEMO.md](docs/DEMO.md) | Demo data, roles, the 12-minute demo script, printable documents, notifications |
| [docs/DEPLOY.md](docs/DEPLOY.md) | Commands, deploying (Cloudflare, Netlify, any static host), link preview, installing the app |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Folder layout, swapping in the real API, services, business rules, branding |
