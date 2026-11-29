# GetTogether — Standalone Web App (for Hostinger)

A standalone port of the GetTogether wedding & event invitation app.
**One address, everything together:** the landing page at `/`, the app
(sign-in + all features) at `/app`, and the Super Admin dashboard at
`/admin` — all served by this one Node.js app, with a real SQLite database.

No Bun, no Muse runtime, no `@hatch/space-sdk`. Plain Node ≥ 20 + Express
+ SQLite (`sql.js` — pure JavaScript/WebAssembly, no native module, so it runs on any Node host).

## What is inside

- `server/index.js` — Express entry. Serves the landing page, the app
  shell, the admin shell, the PWA files and the API.
- `server/api.js` — the whole REST API (see `API.md` for the contract).
- `server/db.js` — SQLite schema (ported from the original app) + seeding.
- `server/seed.js` — starter vendor directory (63 vendors, city-wise prices;
  venues start at PKR 150,000) + countries/cities/currencies.
- `server/themes.js` + `server/themes-data.json` — exactly 100 card designs
  per (religion, event category), incl. the 12 signature designs per Muslim
  wedding function.
- `server/auth.js` — bcrypt passwords + cookie sessions.
- `public/index.html` + `public/assets/` — the real GetTogether landing page
  (adapted: buttons open `/app`, canonical URL is
  `https://gettogether.appsnation.net/`).
- `public/app.html`, `public/app.js`, `public/app.css` — the mobile-first
  single-page app (vanilla JS, no build step).
- `public/manifest.webmanifest` + `public/sw.js` — the PWA: installs from
  the website (Android/Chrome real install prompt; iPhone shows the
  Share → Add to Home Screen steps).
- `data/` — created at runtime: `gettogether.db` (SQLite) + `uploads/`.
  **Never upload this folder** — it holds user accounts and event data.

## Run locally

```bash
npm install
npm start
# → http://localhost:3000   (landing: /  app: /app  admin: /admin)
```

Set `PORT` to change the port (`PORT=3100 npm start`). `NODE_ENV=production`
turns off the dev-mode OTP code (see below).

## Deploy on Hostinger (Web Apps)

**Important — the live address first:** `gettogether.appsnation.net`
currently serves the static landing page as a PHP/HTML site. A Hostinger
Web App cannot reuse a domain that has an active subdomain site, so before
deploying:

1. In hPanel, **remove the PHP/HTML website** `gettogether.appsnation.net`
   (its files are only the static landing page — this project now serves
   the landing page itself, so nothing is lost).
2. Create a site → **Web App** → choose domain `gettogether.appsnation.net` →
   **Upload your files** → upload the ZIP below.
3. The app reads `PORT` from the environment (Hostinger sets it) and needs
   **Node.js 20 or 22**. No build step is needed — `npm start` runs
   `node server/index.js` directly.
4. On first start the app creates `data/gettogether.db` and seeds the vendor
   directory. Keep the `data/` folder on the server — it is the database.
   (Hostinger redeploys replace files; keep a backup of `data/` before
   re-uploading a new version.)

### Build the deployable ZIP

```bash
cd ~/workspace/gettogether-standalone
rm -rf node_modules data
zip -r ../GetTogether-Standalone.zip . -x "node_modules/*" "data/*" ".git/*"
```

That produces `GetTogether-Standalone.zip` (about 18 MB — mostly the
landing-page photos). Upload that ZIP in the Web App flow. After the first
deploy, `npm install` runs on the server. The database is pure JavaScript
(`sql.js`, SQLite compiled to WebAssembly) — there are no native modules,
so no compiler or prebuilt binary is needed on the server.

## Accounts & admin

- Users sign up with **email + password** (bcrypt-hashed) + phone number.
  Google sign-in is **not** built (the button is not shown).
- The 6-digit signup code is **demo-only in dev mode**: `POST /api/auth/send-code`
  returns the code only when `NODE_ENV` is not `production`. In production
  it returns `{ok:true}` with no code — real SMS is not configured.
- Super Admin: sign in, then open `/admin`. **First time:** the page asks you
  to choose a dashboard ID + password (at least 6 characters) and unlocks
  straight into the dashboard — no preset ID/password exists. **Later
  visits:** enter the dashboard ID + password you chose. (API: the unlock
  screen checks `GET /api/admin/credentials-status` first; credentials are
  set with `PUT /api/admin/credentials`.) The admin area shows users,
  events, vendors, bookings, packages, integrations (incl. the Google Maps
  key) and analytics. The dashboard is organised Country → Location (city)
  → Service category: a filter bar on every data tab filters all stats,
  lists and earnings to that scope, with a country/city/service breakdown
  on Overview and an Earnings tab split by plan, service, city and
  country. Lists are paginated server-side (25/50/100 per page) with
  search, so the dashboard stays fast at millions of users.
- **Google Maps:** the live map renders only when a Maps API key is saved
  in Dashboard → Integrations → Google Maps. Until then the app shows an
  honest "not connected yet" note plus the vendor list.

## Honest limits (see PROGRESS.md for the full list)

- **Payments are cash-only, by design** — there is NO payment inside the
  app. Payment details (JazzCash / EasyPaisa wallet name + number, bank
  account, card holder) exist only so the user knows WHERE to pay. The
  user pays in cash — or through their own wallet/bank app — outside
  GetTogether, then confirms it in chat and/or attaches a payment-proof
  screenshot. Gifts are recorded the same way (proof + tracking link).
  Vendor bookings are confirmed as cash-paid (`POST
  /api/offers/:id/confirm-cash`). Admin earns ONLY from vendor
  subscriptions and campaign ad spend — no commission on any transaction.
- No real SMS, no real Google OAuth, no payment gateway (none is needed).
- Vendor reviews show rating + review count only (no review-text endpoint).
- The online songs/themes library needs its base URL connected in
  Integrations; otherwise those buttons show an honest "not connected" note.
