# GetTogether Standalone — API Contract (v1)

Base: same origin. JSON everywhere. Auth = `httpOnly` cookie `gt_session`
set by login/signup. Every response is `{ ok: true, ... }` or
`{ ok: false, error: "message" }` (HTTP 200 normally; 401 when not signed in).

## Reference data (client-side constants — copy from the original app)
- Countries: Pakistan (PKR; Karachi, Lahore, Islamabad, Rawalpindi, Faisalabad,
  Multan, Hyderabad, Peshawar, Quetta, Sialkot, Gujranwala, Bahawalpur,
  Sargodha, Abbottabad, Sukkur, Mardan, Swat (Mingora), Murree, Gilgit,
  Skardu), India (INR), Bangladesh (BDT), United Arab Emirates (AED),
  United Kingdom (GBP), United States (USD), Canada (CAD), Australia (AUD),
  New Zealand (NZD), Ireland (EUR). Dial codes: +92 +91 +880 +971 +44 +1 +1
  +61 +64 +353.
- English-speaking countries (blue theme): United States, United Kingdom,
  Canada, Australia, New Zealand, Ireland. All others: maroon/gold theme.
- Religions: muslim / christian / hindu / other.
- Bundles: muslim = Wedding Bundle [Mehndi, Nikah, Baraat, Walima];
  christian = Wedding Bundle [Ceremony, Reception];
  hindu = Vivah Bundle [Haldi, Sangeet, Vivah, Reception];
  other = Celebration Bundle [Ceremony, Reception].
- Singles: muslim [Birthday, Aqiqah, Engagement, Qawwali Night, Bridal
  Shower, Anniversary, Corporate, Other]; christian [Birthday, Engagement,
  Bridal Shower, Christening, Anniversary, Corporate, Other]; hindu
  [Birthday, Engagement, Bridal Shower, Haldi, Sangeet Night, Anniversary,
  Corporate, Other]; other [Birthday, Engagement, Bridal Shower,
  Anniversary, Corporate, Other].
- Vendor categories: Venue, Catering, Photography, Decor, Makeup,
  Mehndi Artist, Music, Car Rental, Wedding Stationery.
- Payment methods by country (cash-only — these details exist only so the
  user knows WHERE to pay; no payment is taken inside the app): Pakistan
  [JazzCash, EasyPaisa, Bank Transfer, Cash]; India [UPI, Paytm, Bank
  Transfer, Cash]; Bangladesh [bKash, Nagad, Bank Transfer, Cash]; United
  States [Venmo, Cash App, Bank Transfer, Cash]; others [Bank Transfer,
  Cash]. Card / PayPal / Google Pay / Apple Pay are NOT offered.
- Theme: white background, black text, big rounded pill buttons, maroon
  #7F1D2E / gold #C9A227 (Pakistan/Asian) or blue #2F7DF6 / gold (English
  countries). English UI text only. Final logo at
  `/assets/gettogether-logo.webp`, slogan "Every Celebration, Together".
  Splash screen on every app open (~2s): logo animation, gold hairline,
  then fade to the first screen.

## Auth
- `POST /api/auth/signup` {name, email, phone, password, role=host|guest|provider, religion, country, city}
  → `{ user: {id,name,email,phone,role,religion,country,city} }`. Sets session cookie.
- `POST /api/auth/login` {email, password} → `{ user }`. Sets session cookie.
- `POST /api/auth/logout` → `{ ok: true }`.
- `GET /api/auth/me` → `{ user }` or `{ user: null }`.
- `POST /api/auth/send-code` {phone} → dev mode only: `{ code: "123456" }`
  (a demo 6-digit code; in production `{ ok: true }` with no code — real SMS
  is NOT configured). The client shows the code in dev only.
- `GET /api/me/profile` → `{ profile: user }`.
- `PUT /api/me/profile` {name?, religion?, role?, city?, country?} → `{ profile }`.
  Role switch Host ↔ Guest happens here (role=guest blocks host-only writes
  server-side with 403).
- `GET /api/me/payment-settings` → `{ settings: {walletName, walletNumber, bankAccount, cardHolder, cardLast4} }`.
- `PUT /api/me/payment-settings` {walletName, walletNumber, bankAccount, cardHolder, cardLast4} → `{ ok: true }`.

## Events
Event shape: `{ id, title, religion, kind: "bundle"|"single", eventType,
host1, host2, city, country, description, details (object), fontId,
storySettings (object), guestLimit, brideLimit, groomLimit,
salamiAmounts: number[], inviteToken, inviteCode, lat, lng, createdAt,
subEvents: [{ id, name, dateText, timeText, venue, venueAddress, venueLat,
venueLng, themeId, greeting, cardImageUrl, cardBg, cardAccent, cardInk,
cardArt, enabled }], guestCount, confirmedCount, giftTotal, photoCount,
payWalletName, payWalletNumber, payBankAccount, payCardHolder }`.
- `GET /api/events` → `{ events: [...] }` (my events as owner, newest first,
  each with `invited: false`, PLUS events where a guest with my name is on
  the guest list, each with `invited: true`).
- `POST /api/events` {title, religion, kind, eventType, host1, host2, city,
  country, description?, details?, subEvents: [{name, dateText, timeText,
  venue, venueAddress?, venueLat?, venueLng?, themeId?, greeting?,
  enabled?}], guestLimit?, brideLimit?, groomLimit?, salamiAmounts?,
  storySettings?} → `{ event }`. Server generates inviteToken + inviteCode
  (GT-XXXXXX). Guest role → 403.
- `GET /api/events/:id` → `{ event }` (full detail incl. guests, gifts,
  budgetItems, todos, schedule, photos, menu, registry, groupChat).
- `PUT /api/events/:id` {title?, host1?, host2?, city?, description?,
  details?, guestLimit?, brideLimit?, groomLimit?, salamiAmounts?,
  storySettings?, fontId?} → `{ event }`.
- `DELETE /api/events/:id` → `{ ok: true }`.
- `POST /api/events/:id/sub-events` {name, dateText?, timeText?, venue?,
  venueAddress?, venueLat?, venueLng?} → `{ subEvent }`.
- `PUT /api/events/:id/sub-events/:sid` {dateText?, timeText?, venue?,
  venueAddress?, venueLat?, venueLng?, themeId?, greeting?, cardBg?,
  cardAccent?, cardInk?, cardArt?, enabled?} → `{ subEvent }`.
- `GET /api/events/:id/invite` → `{ token, code, url }`
  (url = absolute `/app#/invite/<token>`).
- `GET /api/invite/:token` (public, no auth) → `{ event }` (same shape,
  guests/gifts stripped to counts only).
- `POST /api/invite/:token/rsvp` {name, phone?, adults?, kids?,
  functions?: string[], status: "confirmed"|"declined"} → `{ ok: true }`.
- `POST /api/invite/:token/gift` {guestName, amount, message?, method?,
  link?, trackingLink?, proofBase64?, proofMime?} → `{ id }`.
- `POST /api/invite/join` {code} → `{ token, eventId, title }` (code like GT-XXXXXX).

## Guests (per event, host only except RSVP above)
- `POST /api/events/:id/guests` {name, phone?, side?, adults?, kids?,
  functions?: string[]} → `{ guest }`.
- `PUT /api/events/:id/guests/:gid` {status?, adults?, kids?, side?,
  functions?} → `{ guest }`.
- `DELETE /api/events/:id/guests/:gid` → `{ ok: true }`.
- `POST /api/events/:id/gifts` {guestName, amount, message?, method?,
  link?, trackingLink?, proofBase64?, proofMime?} → `{ id }`.

## Plan: budget, to-do, schedule, co-planners, menu, registry, photos
- `POST /api/events/:id/budget` {category, name, estimated?, actual?,
  note?, dueText?} → `{ item }`.
- `PUT /api/events/:id/budget/:bid` {estimated?, actual?, paid?,
  dueText?, note?} → `{ item }`.
- `DELETE /api/events/:id/budget/:bid` → `{ ok: true }`.
- `POST /api/events/:id/todos` {title, category?, dueText?, parentId?,
  reminderText?} → `{ todo }`.
- `PUT /api/events/:id/todos/:tid` {done?, title?} → `{ todo }`.
- `DELETE /api/events/:id/todos/:tid` → `{ ok: true }`.
- `POST /api/events/:id/schedule` {title, timeText?, note?} → `{ item }`.
- `PUT /api/events/:id/schedule/:sid` {done?} → `{ item }`.
- `DELETE /api/events/:id/schedule/:sid` → `{ ok: true }`.
- `POST /api/events/:id/co-planners` {name, email?, role?} → `{ planner }`.
- `DELETE /api/events/:id/co-planners/:pid` → `{ ok: true }`.
- `POST /api/events/:id/menu` {course, name, detail?} → `{ item }`.
- `DELETE /api/events/:id/menu/:mid` → `{ ok: true }`.
- `POST /api/events/:id/registry` {name, detail?, link?} → `{ item }`.
- `PUT /api/events/:id/registry/:rid/claim` {claimedBy} → `{ item }`.
- `DELETE /api/events/:id/registry/:rid` → `{ ok: true }`.
- `POST /api/events/:id/photos` {dataBase64, mimeType, caption?} → `{ photo: {id, url, caption} }`.
- `DELETE /api/events/:id/photos/:pid` → `{ ok: true }`.

## Vendors
Vendor shape: `{ id, name, category, city, area, rating, reviews, price,
distanceKm, capacity (guests, or null when unstated), tagline, phone, verified, lat, lng, services: [{category,
price, about, imageUrl, packages: [{name, includes, price, imageUrl}],
offers: [{title, percent, validUntil}], saleItems: [{name, price,
salePrice, imageUrl}], paymentModes: []}] }`.
- `GET /api/vendors?category=&city=&country=&q=` → `{ vendors: [...] }`
  (starter directory + provider profiles merged; only cities with vendors
  are offered — the client derives city chips from this list).
- `GET /api/vendors/:id` → `{ vendor }`.
- `GET /api/vendor/profile` (provider, own) → `{ profile }` or `{ profile: null }`.
- `PUT /api/vendor/profile` {businessName, city, area, phone, tagline,
  services: [{category, price, about, imageUrl?, packages?, offers?,
  saleItems?, paymentModes?}], lat?, lng?} → `{ profile }`. Enforced
  service limits by plan: Basic 2, Pro 5, Premium 8.
- `GET /api/themes?religion=&category=` → `{ themes: [{id, name, desc, bg,
  ink, accent, motif, variant, anim, bgAnim, img, religion, category,
  layout, font, premium?}] }` — exactly 100 per (religion, category).

## Jobs, bookings, offers, campaigns, chat, notifications, drafts
- `GET /api/jobs?status=open` → `{ jobs: [...] }` (open jobs with event info).
- `POST /api/events/:id/jobs` {title, category, description?, budgetText?}
  → `{ job }` (auto-filled from the event).
- `POST /api/jobs/:id/apply` {pitch?, priceText?} (provider) → `{ application }`.
- `PUT /api/jobs/:id/applications/:aid` {status: shortlisted|hired|rejected}
  → `{ application }` (hired creates a confirmed booking).
- `POST /api/bookings` {vendorId, eventId, category, price?} → `{ booking }`.
- `PUT /api/bookings/:id` {status: confirmed|cancelled} → `{ booking }`.
- `GET /api/bookings` → `{ bookings: [...] }` (mine: host's or provider's).
- `POST /api/offers` {vendorId, eventId, jobId?, priceAmount, services?,
  dateText?} (provider) → `{ offer }`.
- `GET /api/offers?eventId=` → `{ offers: [...] }`.
- `PUT /api/offers/:id/respond` {accept: true|false} → `{ offer }`.
- `POST /api/offers/:id/confirm-cash` {method} → `{ offer }` (cash-only:
  the host paid the vendor in cash outside the app and confirms it here;
  marks paymentStatus `cash_paid`. No checkout, no gateway, no commission.
  The offer must be `accepted` first.)
- `POST /api/campaigns` {category, headline, body?, city, radiusKm?,
  target?, tags?, dailyBudget?, totalBudget?} (provider) → `{ campaign }`
  (min PKR 300/day; reach estimate = server-computed).
- `GET /api/campaigns` (provider, own) → `{ campaigns: [...] }`.
- `PUT /api/campaigns/:id` {status: active|paused|ended, ...} → `{ campaign }`.
- `DELETE /api/campaigns/:id` → `{ ok: true }`.
- `GET /api/ads` → `{ ads: [...] }` (active campaigns, for vendor lists).
- `GET /api/chats` → `{ chats: [...] }`.
- `POST /api/chats` {vendorId, eventId?} → `{ chat }`.
- `GET /api/chats/:id/messages` → `{ messages: [...] }`.
- `POST /api/chats/:id/messages` {body, attachmentBase64?, attachmentName?,
  attachmentType?} → `{ message }`.
- `GET /api/events/:id/group-chat` → `{ messages: [...] }`.
- `POST /api/events/:id/group-chat` {body} → `{ message }`.
- `GET /api/notifications` → `{ notifications: [...], unread }`.
- `PUT /api/notifications/:id/read` → `{ ok: true }`.
- `PUT /api/notifications/read-all` → `{ ok: true }`.
- `POST /api/drafts` {kind: "event"|"signup", title, step, totalSteps,
  payload} → `{ draft }`.
- `GET /api/drafts` → `{ drafts: [...] }`.
- `DELETE /api/drafts/:id` → `{ ok: true }`.
- `POST /api/uploads` {dataBase64, mimeType} → `{ key, url }`
  (images ≤ 12 MB; served at `/uploads/<key>`).

## Admin (Super Admin dashboard, same origin at /admin)
- `GET /api/admin/credentials-status` → `{ hasCredentials: true/false }`
  (signed-in only). The /admin unlock screen calls this first: when false
  it shows a "Set up your dashboard" form instead of the unlock form.
- `POST /api/admin/unlock` {adminId, password} → `{ ok: true }` when the
  signed-in user's dashboard ID + password match (set via
  `PUT /api/admin/credentials` {adminId, password} — first set needs only
  a signed-in account). Sets an `gt_admin` cookie.
- `GET /api/admin/overview` → `{ totals: {users, events, vendors,
  bookings, jobs, giftsTotal}, usersByCity, eventsByType, eventRows:
  [{id, title, dateText, venue, city, lat, lng, guestsTotal,
  guestsWaiting}], recentActivity: [...], breakdown: {byCountry, byCity,
  byCategory} }`. Accepts `?country=&city=&category=` — every total,
  earning and breakdown row is computed for that scope only. Earnings are
  subscriptions + campaign ad spend only (no commission on cash payments).
- `GET /api/admin/filters` → `{ countries: [{name, cities}], categoriesByCity: {city: [categories]}, categories: [...] }` — options derived
  only from data that exists, so a country lists only its cities with
  providers/events and a city lists only its service categories.
- `GET /api/admin/users?country=&city=&q=&page=&per=` → `{ users, total,
  page, per, pages }` (server-side pagination; per is 10/25/50/100, default
  25; q searches name/email/phone).
- `GET /api/admin/events?country=&city=&q=&page=&per=` → `{ events:
  [{id, title, event_type, religion, country, city, dateText, venue,
  guestsTotal, guestsWaiting, ownerName}], total, page, per, pages }`.
- `GET /api/admin/providers?country=&city=&category=&q=&page=&per=` →
  `{ providers: [{id, name, category, city, area, verified, source}],
  total, page, per, pages }` — seeded directory UNION real vendor profiles.
- `GET /api/admin/earnings?country=&city=&category=` → `{ earnings:
  {subscriptions, adSpend, total, byCountry, byCity, byCategory, byPlan} }`.
- `GET /api/admin/subscriptions?city=&category=&q=&page=&per=` →
  `{ subscriptions: [{..., vendor_name, city, category, amount}], total,
  page, per, pages }` (amount = plan price for the billing period).
- `GET /api/admin/campaigns?city=&category=&q=&page=&per=` →
  `{ campaigns: [...], total, page, per, pages }`.
- `PUT /api/admin/users/:id/role` {role} → `{ user }`.
- `PUT /api/admin/verify-vendor` {vendorId, verified} → `{ ok: true }`.
- `GET /api/admin/plan-config` → `{ plans: [{plan, monthly, yearly,
  serviceLimit, jobLimit}] }` (defaults: Basic 0/0, 2 services, 5 jobs;
  Pro 1499/14990, 5, 25; Premium 2999/29990, 8, unlimited).
- `PUT /api/admin/plan-config` {plan, monthly, yearly, serviceLimit,
  jobLimit} → `{ ok: true }`.
- `GET /api/admin/integrations` → `{ integrations: [{key, status, config}] }`.
- `PUT /api/admin/integrations` {key, status, config} → `{ ok: true }`
  (keys: google_maps, media_library — no payment-gateway integrations; payments are cash-only).
- `GET /api/admin/backup` (admin unlock required) → streams the live
  `data/gettogether.db` file as a `gettogether-backup.db` download, so a
  copy of the live DB can be kept before every deploy.
- `GET /api/admin/backup-status` (admin unlock required) → `{ ok: true,
  primaryExists, backupExists, primarySize, backupSize, backupMtime }` —
  whether a backup is in step with the live DB — plus (v17) `locations`
  (every backup location: sibling of the app folder, account home,
  sibling of the app folder's parent, GT_BACKUP_DIR when set — each with
  exists/size/updatedAt), `lastBackupError`, `lastBackupOkAt` and
  `protected` (a backup that was present at boot but failed to restore
  is never overwritten by a fresh seed). The v15 fields still describe
  the first healthy location.
- `POST /api/admin/restore` (admin unlock required) {dataBase64} → the
  uploaded DB (≤8 MB, SQLite magic-byte checked) is validated — it must
  open and contain a `users` table — before it replaces the live DB; the
  server reloads it, re-applies the schema and refreshes the sibling
  backup. Returns `{ ok: true, users, events, vendors }` counts.
- `POST /api/auth/reset-all` (signed-in user, own data wipe) → `{ ok: true }`.

## Client routes (hash routing inside /app; /admin boots the same shell)
- `/` landing page. `/app` app shell, hash routes: `#/home` `#/create`
  `#/card/:id` `#/story/:id` `#/vendors` `#/vendors/:id` `#/plan/:id`
  `#/messages` `#/profile` `#/invite/:token` `#/deals`.
- `/admin` admin shell: Gmail-style email sign-in first, then dashboard
  ID + password unlock, then the left-sidebar tabs: Overview / Events /
  Calendar / Events Map / Users / Providers / Packages / Subscriptions /
  Campaigns/Ads / Integrations / Earnings / Settings. The data tabs share
  a Country → Location (city) → Service category filter bar (options come
  only from data that exists); every list is paginated server-side
  (25/50/100 per page) with search, so the dashboard stays fast at
  millions of users.
- Public invite: `/app#/invite/<token>` works without sign-in.
