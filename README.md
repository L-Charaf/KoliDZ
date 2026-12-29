# KoliDZ (كولي ديزاد) — Algerian Parcel Tracking PWA

A modern, offline-ready parcel tracking Progressive Web App built for Algerian shoppers ordering from **AliExpress** and **Temu**.
**Made by Charaf_Dev**

---

## What's Included
- **Design System**: Mobile-first glassmorphism UI expanding cleanly to desktop, Dark / Light / Auto themes, live accent color picker, Arabic (RTL default) / French / English with `Intl.PluralRules` and bidirectional text handling, `prefers-reduced-motion` + manual toggle, custom SVG route illustrations, shimmer skeletons, haptics, and confetti on delivery.
- **Core Features**: Paste tracking number, auto-detect codes from pasted order messages, on-device camera barcode scan (`BarcodeDetector`), custom name, store tag, local photo attachment, tags, notes, search, status filters, sorting, archive, and delete with undo.
- **Power Features**: Buyer protection countdown, ready-made AR/FR/EN dispute & Algérie Poste message templates, `.ics` calendar reminders, shareable parcel card PNG + offline QR code, JSON backup export/import, personal stats & achievement badges, optional onboarding tour, single-config affiliate Deals section, and single-parcel live refresh.
- **Server-Side Tracking & Notifications**: All tracking results render strictly inside KoliDZ's own design with no third-party widgets, links, or brand names shown to users. Server-side adapter (`src/server/trackingProvider.ts`) supports **17TRACK API v2.2** (default) and **Ship24**, selectable via `TRACKING_PROVIDER`, with PostgreSQL caching, monthly quota protection (keeps last known status with a friendly message when quota ends), password-protected Admin quota panel, webhook listeners, and free VAPID Web Push notifications inside a **single unified service worker**.
- **Local-First Privacy**: New users start empty with **Add parcel**. All personal parcel names, photos, tags, and notes stay on-device in `localStorage`. Lazy-loaded routes and modals keep initial mobile load fast. Zero AI calls, zero user accounts, zero invented prices or customs fees.

---

## Clean Folder Structure

```
src/
├── config/
│   ├── app.config.ts       # Feature flags, credit, defaults, storage keys
│   └── theme.config.ts     # Accent color presets
├── i18n/
│   ├── ar.ts               # Arabic (RTL default) texts & status explanations
│   ├── fr.ts               # French texts & status explanations
│   ├── en.ts               # English texts & status explanations
│   └── index.ts            # Translation helper & date formatters
├── types/
│   └── parcel.ts           # Shared TypeScript interfaces
├── services/
│   ├── tracking/
│   │   ├── types.ts            # Swappable TrackingProvider interface
│   │   └── providerAdapter.ts  # Client adapter calling server /api/track
│   ├── trackingParser.ts   # Regex auto-detection from pasted messages
│   ├── storage.ts          # localStorage helpers & local image compression
│   ├── haptics.ts          # Safe navigator.vibrate wrapper
│   └── confetti.ts         # Lightweight canvas confetti burst
├── hooks/
│   ├── useParcels.ts       # Parcel state, CRUD, archive, undo, filtering
│   ├── useTheme.ts         # Dark/light/auto, accent vars, RTL/LTR sync
│   ├── usePWAInstall.ts    # Install prompt hook (Android/Desktop/iOS)
│   └── useOnlineStatus.ts  # Connectivity detection
├── components/
│   ├── layout/             # Header, BottomNav, Footer
│   ├── ui/                 # Toast, SkeletonCard, PWAInstallButton, OfflineIndicator
│   └── illustrations/      # Custom SVG stage illustrations
├── features/
│   ├── parcels/            # ParcelCard, JourneyTimeline, FilterToolbar, AddParcelModal, BarcodeScanner, ParcelDetailSheet
│   ├── guide/              # StatusGuideView
│   └── settings/           # SettingsView
└── server/
    ├── adminAuth.ts        # scrypt passcode verification & Bearer session tokens
    ├── db.ts               # PostgreSQL connection (DATABASE_URL) & schema init
    ├── push.ts             # VAPID Web Push sender & endpoint allowlist
    ├── rateLimit.ts        # Bounded per-IP sliding-window rate limiter
    └── trackingProvider.ts # Dual adapter: 17TRACK API v2.2 (default) & Ship24
server.ts                   # Express server (Vite middleware in dev, dist/ in prod)
render.yaml                 # Render Blueprint deployment config
```

---

## How to Customize

### 1. Edit Texts & Status Explanations
All interface copy, status explanations, and "what to do now" advice live in:
- `src/i18n/ar.ts` (Arabic)
- `src/i18n/fr.ts` (French)
- `src/i18n/en.ts` (English)

### 2. Edit Accent Colors & Theme Tokens
- Add, remove, or edit accent presets in `src/config/theme.config.ts`.
- Adjust base canvas surfaces, glass blur, or typography in `src/index.css`.

### 3. Toggle Features
Enable or disable capabilities in `src/config/app.config.ts`:
```ts
features: {
  barcodeScanner: true,
  autoDetectTracking: true,
  photoAttachment: true,
  confettiOnDelivery: true,
  hapticFeedback: true,
  statusGuide: true,
  offlineCache: true,
  liveTracking: true,
  pushNotifications: true,
  // ...
}
```

### 4. Tracking Provider Adapter (Server-Side)
All external tracking calls stay strictly on the server inside `src/server/trackingProvider.ts`, while the browser only calls `/api/track` via `src/services/tracking/providerAdapter.ts`.

- **Default (`TRACKING_PROVIDER=17track`)**: Uses the official **17TRACK API v2.2** endpoints (`POST https://api.17track.net/track/v2.2/register` and `POST https://api.17track.net/track/v2.2/gettrackinfo`) with the `17token` header. Webhook endpoint: `POST /api/webhooks/17track` (verified via lowercase hex `SHA256(rawBody + "/" + TRACK17_API_KEY)` against the `sign` header).
- **Alternative (`TRACKING_PROVIDER=ship24`)**: Uses the **Ship24 API v1** endpoints with `SHIP24_API_KEY`. Webhook endpoint: `POST /api/webhooks/ship24` (verified via `x-ship24-secret` or `Authorization: Bearer ...` matching `SHIP24_WEBHOOK_SECRET`).
- **Quota exhaustion**: When the monthly limit is reached (or the provider returns quota-exhausted error `-18019908` / HTTP `429`/`402`), the server returns `status: "quota_exceeded"` without any third-party brand name or link. The UI shows a friendly localized message and preserves each parcel's last known status.

---

## Deployment on Render + Neon Postgres (Zero Google-Only Services)

This app runs as a standard Node.js + Express web service with no Google-only platform dependencies.

### Step 1: Create a Free Neon Postgres Database
1. Sign up or log in at [https://neon.tech](https://neon.tech).
2. Click **Create Project**, choose the closest region to Europe/Algeria (for example, Frankfurt or London), and pick PostgreSQL 16+.
3. In your Neon dashboard, click **Connection Details** and copy the **pooled** PostgreSQL connection string (`postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require`).

> The server automatically creates the required tables (`tracking_cache`, `push_subscriptions`, `quota_usage`, `app_meta`) on first startup once `DATABASE_URL` is set. No user accounts or personal parcel names/photos/notes are ever stored in Postgres.

### Step 2: Push Your Code to GitHub / GitLab
Commit and push this repository to a GitHub or GitLab repository.

### Step 3: Deploy on Render
You can deploy either via Blueprint (`render.yaml`) or manually:

**Option A — Blueprint (`render.yaml`)**
1. In the Render dashboard, click **New + → Blueprint**.
2. Connect your repository; Render automatically detects `render.yaml`.
3. Fill in the secret environment variables (at minimum `DATABASE_URL`).
4. Click **Apply** and wait for the first deploy to turn green.

**Option B — Manual Web Service**
1. In Render, click **New + → Web Service** and connect your repository.
2. Configure the service:
   - **Runtime**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Add environment variables under **Environment** (see table below).
4. Click **Create Web Service**.

### Step 4: Verify Deployment
Open `https://<your-service>.onrender.com/api/health`. You should see:
```json
{
  "ok": true,
  "mode": "offline",
  "database": "connected"
}
```
Once `TRACK17_API_KEY` (or `SHIP24_API_KEY` when `TRACKING_PROVIDER=ship24`) is configured, `"mode"` switches to `"live"`. If `DATABASE_URL` is left empty, the app still runs cleanly on device storage with `"database": "not_configured"`.

### Environment Variables

**None of these environment variables are required to start or run KoliDZ.** If you leave all of them unset, the app starts cleanly in local-only mode: adding parcels, offline PWA support, stats, templates, calendar reminders, QR/image sharing, and backup export/import all work immediately, while live tracking, push notifications, and admin quota features stay disabled until configured.

| Variable | Required? | What it is | Where to get it | Example format |
| :--- | :--- | :--- | :--- | :--- |
| `DATABASE_URL` | **No** (required only for server caching, push subscriptions, and quota tracking) | Connection string for your external PostgreSQL database. Stores only `tracking_cache`, `push_subscriptions`, `quota_usage`, and `app_meta` (never user accounts, names, photos, or notes). | [Neon](https://neon.tech) dashboard → your project → **Connection Details** → copy the **pooled** connection string. | `postgresql://neondb_owner:AbC123xyz@ep-cool-forest-123456-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require` |
| `APP_URL` | **No** (recommended on Render) | Public base URL of your deployed site, used for reference links and deployment configuration. | Render dashboard → your Web Service → copy the generated `.onrender.com` URL (or your custom domain). | `https://KoliDZ-parcel-tracker.onrender.com` |
| `PORT` | **No** (auto-set by Render) | TCP port the Express server listens on. Defaults to `3000` when unset. | Set automatically by Render. Locally, leave unset or choose any free port. | `3000` |
| `NODE_ENV` | **No** (set automatically by `npm start` and `render.yaml`) | Tells the server whether to serve Vite dev middleware (`development`) or the compiled `dist/` static build (`production`). | Set automatically to `production` in `npm start` and `render.yaml`. | `production` |
| `TRACKING_PROVIDER` | **No** (defaults to `17track`) | Selects which server-side tracking API adapter handles `POST /api/track`. Accepted values: `17track` or `ship24`. | Set directly in your Render environment variables. | `17track` |
| `TRACK17_API_KEY` | **No** (required for live tracking when `TRACKING_PROVIDER=17track`) | Server-side API key (`17token` header) for the official **17TRACK API v2.2** (`register` and `gettrackinfo`). Also used to verify incoming `POST /api/webhooks/17track` signatures (`SHA256(rawBody + "/" + TRACK17_API_KEY)`). Never sent to the browser. | Sign up at [17TRACK API](https://api.17track.net) → Dashboard → Security / API Key. | `0123456789ABCDEF0123456789ABCDEF` |
| `TRACK17_MONTHLY_LIMIT` | **No** (defaults to `100`) | Maximum number of monthly 17TRACK API registrations allowed before the server pauses new live calls and keeps each parcel's last known status with a friendly message. | Match the monthly quota of your 17TRACK API plan. | `100` |
| `SHIP24_API_KEY` | **No** (required only when `TRACKING_PROVIDER=ship24`) | Server-side API key for the optional Ship24 tracking adapter (`POST /api/track`). Never sent to the browser. | Sign up at [Ship24](https://www.ship24.com) → Developer / API dashboard → create an API key. | `s24_live_0123456789abcdef0123456789abcdef` |
| `SHIP24_WEBHOOK_SECRET` | **No** (required only for Ship24 webhook push triggers) | Shared secret checked via timing-safe comparison on `POST /api/webhooks/ship24` (`x-ship24-secret` header or `Authorization: Bearer ...`). When missing, the webhook route returns `503`. | Generate a random string (`openssl rand -hex 32`) and enter the exact same value in Ship24's webhook settings. | `9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08` |
| `SHIP24_MONTHLY_LIMIT` | **No** (defaults to `100`) | Maximum number of monthly Ship24 API calls allowed before the server pauses new live calls and keeps the last known status. | Match the monthly quota of your Ship24 plan. | `100` |
| `VAPID_PUBLIC_KEY` | **No** (required only for Web Push notifications; also needs `VAPID_PRIVATE_KEY` and `DATABASE_URL`) | Public VAPID key returned to browsers so users can subscribe to status-change push notifications. | Run `npx web-push generate-vapid-keys` locally and copy the `Public Key`. | `BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U` |
| `VAPID_PRIVATE_KEY` | **No** (required only for Web Push notifications; also needs `VAPID_PUBLIC_KEY` and `DATABASE_URL`) | Private VAPID key used strictly server-side to sign push notification requests. Never exposed to the browser. | Generated together with `VAPID_PUBLIC_KEY` via `npx web-push generate-vapid-keys` (copy the `Private Key`). | `UUxI4O8-FbRouAf7-7OTt9jt4oJ9c_5yF1j3k8mQ2wE` |
| `VAPID_SUBJECT` | **No** (defaults to `mailto:notifications@KoliDZ.local`) | Contact URI (`mailto:` email or `https:` URL) sent with Web Push requests so push services can reach you if needed. | Your own email address prefixed with `mailto:` (or your app's `https://` URL). | `mailto:admin@example.com` |
| `ADMIN_PASSCODE` | **No** (required in production to enable the Admin Quota panel) | Passcode protecting the Admin Quota view (`/api/admin/quota`). In production, admin access stays disabled unless this variable is set (`/api/admin/setup` is disabled when `NODE_ENV=production`). | Choose a strong password yourself (8+ characters recommended). | `MyStrongAdminPass!2026` |
| `SESSION_SECRET` | **No** (auto-generated in memory on each boot if unset) | HMAC secret used to sign short-lived (2-hour) admin session Bearer tokens. If omitted, a random 32-byte secret is generated on startup (admin sessions reset on server restart). | Generate a random string (`openssl rand -hex 32`). | `4e07408562bedb8b60ce05c1decfe3ad16b72230967de01f640b7e4729b49fce` |

> **Security tip**: Keep all secrets in Render's **Environment** tab (or a local `.env` file that is git-ignored). Never commit real values into Git or `.env.example`.

### Customize Deals & Message Templates
- **Affiliate Deals**: Edit `src/config/deals.config.ts` (only `https://` links are displayed).
- **Dispute / Post Office Templates**: Edit `src/services/templates.ts`.
- **Tracking Provider Adapter**: Server-side 17TRACK v2.2 & Ship24 logic lives in `src/server/trackingProvider.ts`; client-side calls live in `src/services/tracking/providerAdapter.ts`.

> **Tip for Render free tier**: Free web services spin down after inactivity. The app works fully offline via its PWA service worker while the server wakes up.

---

## Local Development
```bash
cp .env.example .env
# Optional: paste your Neon DATABASE_URL into .env

npm install
npm run dev      # Starts Express + Vite dev middleware on http://localhost:3000
npm run build    # Builds client (dist/) and server bundle (dist-server/server.js)
npm start        # Runs the production server locally
```

