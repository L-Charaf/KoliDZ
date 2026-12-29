# Security Summary

This audit reviewed KoliDZ across server endpoints, browser storage, push notifications, webhook handling, backup imports, input validation, and dependencies without changing the visual design.

## Overall Status

- **Critical issues found:** 0
- **High issues found & fixed:** 3
- **Medium issues found & fixed:** 5
- **Low issues found & fixed:** 4
- **Build & TypeScript checks:** Passed
- **Security & stress tests:** All automated unit, dev-server, and production-server checks passed
- **Dependency audit:** 0 runtime vulnerabilities; 3 moderate build-time-only advisories inside `vite-plugin-pwa > workbox-build > glob / minimatch`

---

## Findings & Fixes (Severity Order)

### High

1. **Missing rate limiting on tracking quota, admin login, push, and webhook routes**
   - *How to reproduce (before fix):* Send repeated rapid `POST /api/track` or `POST /api/admin/login` requests from the same client; every request was processed immediately, allowing Ship24 quota exhaustion or unlimited admin passcode guessing.
   - *Fix applied:* Added bounded in-memory sliding-window rate limiters (`Retry-After` header, capped at 10,000 tracked IPs, automatic cleanup) in `src/server/rateLimit.ts` and wired them into `server.ts` (`20/min` and `60/hr` on `/api/track`, `8/15min` on `/api/admin/login` and `/api/admin/setup`, `20/min` on push endpoints, `120/min` on webhooks).

2. **Arbitrary Web Push endpoint acceptance (server-side request forgery risk)**
   - *How to reproduce (before fix):* Send `POST /api/push/subscribe` with an internal or non-push URL such as `https://127.0.0.1/internal` or `https://169.254.169.254/latest/meta-data/`; the server previously stored and later contacted arbitrary endpoints.
   - *Fix applied:* Added strict HTTPS host allowlisting (`fcm.googleapis.com`, `android.googleapis.com`, `push.services.mozilla.com`, `notify.windows.com`, `push.apple.com`, port empty or `443`, no embedded credentials, max 2048 characters) plus base64url key length/format validation in `src/server/push.ts` and `server.ts`.

3. **Unauthenticated push unsubscription allowed deleting another user's subscription**
   - *How to reproduce (before fix):* Send `POST /api/push/unsubscribe` with only someone else's push endpoint URL; the subscription was deleted without proving ownership.
   - *Fix applied:* Updated `server.ts`, `src/server/db.ts`, and `src/services/pushClient.ts` to require the subscriber's matching `auth` key on unsubscribe.

### Medium

4. **Admin sign-out did not invalidate active session tokens & hashing blocked the event loop**
   - *How to reproduce (before fix):* Copy the admin Bearer token, click Sign out, then send `GET /api/admin/quota` with the old token — it stayed valid for up to 2 hours.
   - *Fix applied:* Switched passcode hashing/verification to non-blocking `crypto.scrypt`, added per-token `jti` revocation with `POST /api/admin/logout` (capped at 5,000 active revocations, auto-pruned by expiry), rejected whitespace-only or oversized (>256 char) passcodes, and wired `AdminQuotaPanel` to revoke tokens on sign-out.

5. **Missing production security headers and cross-origin checks on browser API routes**
   - *How to reproduce (before fix):* Send `POST /api/track` with `Origin: https://evil.example` (previously allowed) or inspect production responses (no Content-Security-Policy, HSTS, or Permissions-Policy).
   - *Fix applied:* Added `Permissions-Policy`, `X-DNS-Prefetch-Control`, `Cross-Origin-Resource-Policy`, production `Strict-Transport-Security`, and production `Content-Security-Policy` (`script-src 'self'`, `object-src 'none'`, iframe-compatible without `frame-ancestors`), plus same-origin `Origin` enforcement on non-GET `/api/*` requests (excluding `/api/webhooks/ship24`).

6. **Unbounded webhook and Ship24 event payloads**
   - *How to reproduce (before fix):* Send a webhook payload containing hundreds of tracking items or thousands of events with multi-kilobyte descriptions.
   - *Fix applied:* Capped webhooks at 25 tracking items per call, strictly checked string header types in webhook authentication, capped `normalizeShip24Events()` to 60 events, and clamped string lengths (`courierName`: 60, `location`: 120, `rawDescription`: 240, `eventId`: 64) with timestamp validation.

7. **Oversized backups, giant base64 images, and huge tracking pastes could freeze the browser or fill local storage**
   - *How to reproduce (before fix):* Import a backup JSON larger than 5 MB or containing thousands of parcels / giant base64 images, attach a massive image, or paste 100k+ characters into the tracking auto-detect box.
   - *Fix applied:* Added 5 MB file limit before reading in `SettingsView.tsx` and `backup.ts`, capped imported parcels at 500 and photo data URLs at 400,000 characters, capped raw attached photos at 12 MB in `AddParcelModal.tsx`, and sliced pasted text to 8,000 characters in `trackingParser.ts`.

8. **First-run admin setup disabled in production**
   - *How to reproduce (before fix):* If `DATABASE_URL` was set on Render without `ADMIN_PASSCODE`, the first caller to `POST /api/admin/setup` could claim the admin passcode.
   - *Fix applied:* Disabled `POST /api/admin/setup` (`404`) in production, stopped falling back to DB-stored passcodes in production, and returned `503` on `/api/admin/login` and `/api/admin/quota` unless `ADMIN_PASSCODE` is set.
   - *Render proxy IP hardening:* Scoped `trust proxy = 1` and `X-Forwarded-Host` to production/Render (ignored in local dev), normalized IPv4-mapped IPv6 addresses, and preferred validated `True-Client-IP` / `CF-Connecting-IP` headers when `RENDER=true`.
   - *17TRACK CSP check:* Confirmed `Track17FallbackModal` renders only an external link (`https://t.17track.net/...`) with no embedded script or iframe, so `script-src 'self'` does not block it.

### Low

9. **Unsafe notification click URL redirect**
   - *How to reproduce (before fix):* A notification payload containing a protocol-relative (`//evil.example`) or external URL could be passed straight to `clients.openWindow()`.
   - *Fix applied:* Restricted `targetUrl` in `public/push-sw.js` to same-origin relative paths (`rawUrl.startsWith('/') && !rawUrl.startsWith('//')`).

10. **Malformed or oversized JSON API bodies returned framework defaults**
    - *How to reproduce (before fix):* Send `{malformed` or a 120 KB JSON body to `POST /api/track`.
    - *Fix applied:* Added an Express error handler returning clean JSON (`400 Invalid JSON payload`, `413 Request payload too large`) with no stack traces.

11. **Missing input length caps & rapid double-click race conditions**
    - *How to reproduce (before fix):* Rapidly click Refresh All, Add Parcel submit, single-parcel Refresh, or Push toggle, or pass an invalid `orderDate` string.
    - *Fix applied:* Added synchronous `useRef` mutexes in `useParcels.ts`, `AddParcelModal.tsx`, and `ParcelDetailSheet.tsx`, added `maxLength` bounds across parcel and admin forms, guarded `orderDate` parsing against invalid dates, and disabled the admin submit button while loading.

12. **Checked areas with no issues found**
    - **SQL injection:** Every query in `src/server/db.ts` uses parameterized placeholders (`$1`, `$2`, ...).
    - **Script injection (XSS):** Zero `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, or `new Function` usages exist in the codebase. React escapes user-entered names, notes, and tags automatically; `javascript:` image URLs are stripped during backup import.
    - **Secrets exposure:** No server secrets are sent to the browser or printed to logs; `/api/config` returns booleans only.

---

## PoC Verification

All checks below ran after the final build and server restart:

1. **Static & Build Checks**
   - `compile_applet` (Vite + esbuild server bundle): **Passed**
   - `lint_applet` (`tsc --noEmit`): **Passed**
   - `dist/index.html` inspection: **Zero inline `<script>` tags** (compatible with strict `script-src 'self'`).
   - `bun audit`: **0 runtime advisories**; 3 moderate advisories solely in build-time `vite-plugin-pwa > workbox-build > glob@11.1.0 / minimatch@10.2.6, 5.1.9`.

2. **Unit & Input Stress Suite (`npx tsx`)**
   - Huge 120 KB tracking paste completes well under 200 ms and bounds scanning at 8,000 characters.
   - Broken JSON, `null`, and >5 MB backup strings cleanly return `{ ok: false }`.
   - Backup import strips `javascript:` and >400 KB base64 photo URLs, clamps invalid store/stage/status values, caps tags at 5, rejects `protectionDays > 180`, caps events and field lengths, and caps parcel count at 500.
   - Push endpoint allowlist accepts official HTTPS push hosts and rejects `http:`, `127.0.0.1`, `169.254.169.254`, lookalike hosts (`evil.example/fcm.googleapis.com`), embedded credentials, non-443 ports, and >2048-char URLs.
   - Admin token verifies while active, fails when tampered, and fails immediately after `revokeAdminToken()`.
   - `normalizeShip24Events()` caps at 60 events and clamps ID, location, courier name, and description lengths.

3. **Live HTTP Checks (Dev port 3000 & Temp Production port 3099)**
   - Security headers present; `X-Powered-By` removed.
   - Production CSP (`script-src 'self'`, `object-src 'none'`, iframe-compatible) and HSTS verified on port 3099.
   - Malformed JSON returns JSON `400`; 120 KB body returns JSON `413`; unknown `/api/*` returns JSON `404`.
   - Cross-origin `Origin: https://evil.example` on `POST /api/track` returns `403`.
   - SQL-injection-style tracking string returns `400`.
   - Push unsubscribe without `auth` or with `https://127.0.0.1/internal` returns `400`.
   - Webhook returns `503` when unconfigured, `401` when secret is missing or wrong, and `200` when valid secret matches.
   - Admin login returns `401` on wrong passcode, `200` with token on valid passcode, allows `/api/admin/quota`, revokes token on `/api/admin/logout` (`401` on reuse).
   - Rate limiters return `429` with numeric `Retry-After` on admin brute force (after 8 attempts) and `/api/track` flooding (after 20 requests/min).

---

## What Could Not Be Tested

- **Live Neon PostgreSQL database:** Executing real SQL queries, concurrent pool pressure, and schema migrations against a live Postgres instance (no `DATABASE_URL` configured in this environment).
- **Live Ship24 API & real webhook traffic:** End-to-end live tracking fetches, real quota incrementing, 429/402 fallback transitions, and real webhook signatures (no `SHIP24_API_KEY` configured).
- **Real browser Web Push delivery:** End-to-end VAPID encryption and delivery across Chrome/Android, Firefox, Edge, and iOS Safari PWAs.
- **Physical device QA:** Camera barcode scanning, real offline service worker reload behavior, slow 3G network throttling, and touch-screen rapid taps on budget Android phones.
- **Render deployment environment:** Real `X-Forwarded-For` / `X-Forwarded-Host` proxy behavior and multi-instance deployments (note: in-memory rate limiters and token revocations are per-instance; fine for Render's single free instance, would need Redis/Postgres if scaled horizontally).
- **Cross-browser automated UI tests:** Real browser rendering of CSP-protected fonts/assets, RTL/LTR layout under extreme user input, and `localStorage` quota-full handling in a real browser.
- **Build-time dependency advisories:** The 3 moderate advisories in `vite-plugin-pwa > workbox-build > glob / minimatch` only affect the build tool, not runtime traffic, and were not forcibly upgraded to avoid breaking the Vite/PWA build chain.
