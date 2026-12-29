// server.ts
import "dotenv/config";
import crypto2 from "crypto";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// src/server/adminAuth.ts
import crypto from "crypto";

// src/server/db.ts
import { Pool } from "pg";
var pool = null;
var lastStatus = "not_configured";
function isLocalDatabaseUrl(url) {
  try {
    const parsed = new URL(url);
    const host2 = parsed.hostname.toLowerCase();
    return host2 === "localhost" || host2 === "127.0.0.1" || host2 === "::1";
  } catch {
    return false;
  }
}
function getPool() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    lastStatus = "not_configured";
    return null;
  }
  if (!pool) {
    pool = new Pool({
      connectionString,
      ssl: isLocalDatabaseUrl(connectionString) ? false : { rejectUnauthorized: true },
      max: 10,
      idleTimeoutMillis: 3e4,
      connectionTimeoutMillis: 1e4
    });
    pool.on("error", () => {
      lastStatus = "error";
    });
  }
  return pool;
}
async function checkDatabaseHealth() {
  const db = getPool();
  if (!db) {
    lastStatus = "not_configured";
    return lastStatus;
  }
  try {
    await db.query("SELECT 1");
    lastStatus = "connected";
    return lastStatus;
  } catch {
    lastStatus = "error";
    return lastStatus;
  }
}
async function initDatabase() {
  const db = getPool();
  if (!db) {
    lastStatus = "not_configured";
    return lastStatus;
  }
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS tracking_cache (
        tracking_number TEXT PRIMARY KEY,
        provider TEXT NOT NULL DEFAULT 'ship24',
        registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        status_key TEXT NOT NULL DEFAULT 'order_placed',
        stage TEXT NOT NULL DEFAULT 'china',
        carrier_name TEXT,
        events_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        raw_updated_at TIMESTAMPTZ
      );
    `);
    await db.query(`
      CREATE TABLE IF NOT EXISTS push_subscriptions (
        id BIGSERIAL PRIMARY KEY,
        endpoint TEXT NOT NULL UNIQUE,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        tracking_number TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await db.query(`
      CREATE INDEX IF NOT EXISTS idx_push_subscriptions_tracking
      ON push_subscriptions (tracking_number);
    `);
    await db.query(`
      CREATE TABLE IF NOT EXISTS quota_usage (
        month_key TEXT PRIMARY KEY,
        requests_used INTEGER NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await db.query(`
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    lastStatus = "connected";
    return lastStatus;
  } catch {
    lastStatus = "error";
    return lastStatus;
  }
}
function currentMonthKey() {
  return (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
}
async function getCachedTracking(trackingNumber) {
  const db = getPool();
  if (!db) return null;
  const { rows } = await db.query(
    `SELECT tracking_number, provider, registered_at, last_checked_at,
            status_key, stage, carrier_name, events_json, raw_updated_at
     FROM tracking_cache
     WHERE tracking_number = $1
     LIMIT 1`,
    [trackingNumber]
  );
  return rows[0] ?? null;
}
async function upsertCachedTracking(data) {
  const db = getPool();
  if (!db) return;
  await db.query(
    `INSERT INTO tracking_cache (
        tracking_number, provider, registered_at, last_checked_at,
        status_key, stage, carrier_name, events_json, raw_updated_at
      )
      VALUES ($1, $2, NOW(), NOW(), $3, $4, $5, $6::jsonb, $7)
      ON CONFLICT (tracking_number) DO UPDATE SET
        provider = EXCLUDED.provider,
        last_checked_at = NOW(),
        status_key = EXCLUDED.status_key,
        stage = EXCLUDED.stage,
        carrier_name = EXCLUDED.carrier_name,
        events_json = EXCLUDED.events_json,
        raw_updated_at = COALESCE(EXCLUDED.raw_updated_at, tracking_cache.raw_updated_at)`,
    [
      data.trackingNumber,
      data.provider,
      data.statusKey,
      data.stage,
      data.carrierName ?? null,
      JSON.stringify(data.events),
      data.rawUpdatedAt ?? null
    ]
  );
}
async function getMonthlyQuotaUsed(monthKey = currentMonthKey()) {
  const db = getPool();
  if (!db) return 0;
  const { rows } = await db.query(
    `SELECT requests_used FROM quota_usage WHERE month_key = $1 LIMIT 1`,
    [monthKey]
  );
  return Number(rows[0]?.requests_used ?? 0);
}
async function incrementMonthlyQuota(amount = 1, monthKey = currentMonthKey()) {
  const db = getPool();
  if (!db) return 0;
  const { rows } = await db.query(
    `INSERT INTO quota_usage (month_key, requests_used, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (month_key) DO UPDATE SET
       requests_used = quota_usage.requests_used + $2,
       updated_at = NOW()
     RETURNING requests_used`,
    [monthKey, amount]
  );
  return Number(rows[0]?.requests_used ?? 0);
}
async function getAdminStats() {
  const monthKey = currentMonthKey();
  const db = getPool();
  if (!db) {
    return { cachedCount: 0, pushCount: 0, requestsUsed: 0, monthKey };
  }
  const [cacheRes, pushRes, quotaUsed] = await Promise.all([
    db.query("SELECT COUNT(*)::text AS count FROM tracking_cache"),
    db.query("SELECT COUNT(*)::text AS count FROM push_subscriptions"),
    getMonthlyQuotaUsed(monthKey)
  ]);
  return {
    cachedCount: Number(cacheRes.rows[0]?.count ?? 0),
    pushCount: Number(pushRes.rows[0]?.count ?? 0),
    requestsUsed: quotaUsed,
    monthKey
  };
}
async function upsertPushSubscription(sub) {
  const db = getPool();
  if (!db) return false;
  await db.query(
    `INSERT INTO push_subscriptions (endpoint, p256dh, auth, tracking_number, created_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (endpoint) DO UPDATE SET
       p256dh = EXCLUDED.p256dh,
       auth = EXCLUDED.auth,
       tracking_number = EXCLUDED.tracking_number`,
    [sub.endpoint, sub.p256dh, sub.auth, sub.trackingNumber]
  );
  return true;
}
async function deletePushSubscription(endpoint) {
  const db = getPool();
  if (!db) return false;
  await db.query(`DELETE FROM push_subscriptions WHERE endpoint = $1`, [endpoint]);
  return true;
}
async function getSubscriptionsForTracking(trackingNumber) {
  const db = getPool();
  if (!db) return [];
  const { rows } = await db.query(
    `SELECT id::text, endpoint, p256dh, auth, tracking_number
     FROM push_subscriptions
     WHERE tracking_number = $1`,
    [trackingNumber]
  );
  return rows;
}
async function getMeta(key) {
  const db = getPool();
  if (!db) return null;
  const { rows } = await db.query(
    `SELECT value FROM app_meta WHERE key = $1 LIMIT 1`,
    [key]
  );
  return rows[0]?.value ?? null;
}
async function insertMetaOnce(key, value) {
  const db = getPool();
  if (!db) return false;
  const res = await db.query(
    `INSERT INTO app_meta (key, value, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO NOTHING`,
    [key, value]
  );
  return (res.rowCount ?? 0) > 0;
}
async function closeDatabase() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

// src/server/adminAuth.ts
var ADMIN_META_KEY = "admin_passcode_hash";
var SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString("hex");
var TOKEN_TTL_MS = 2 * 60 * 60 * 1e3;
function hashPasscode(passcode) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(passcode, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}
function verifyScryptHash(passcode, stored) {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(passcode, salt, 32);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}
function safeCompareStrings(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
async function getAdminAuthStatus() {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return { configured: true, needsSetup: false, envOverride: true };
  }
  const dbStatus = await checkDatabaseHealth();
  if (dbStatus !== "connected") {
    return { configured: false, needsSetup: false, envOverride: false };
  }
  const hash = await getMeta(ADMIN_META_KEY);
  return {
    configured: Boolean(hash),
    needsSetup: !hash,
    envOverride: false
  };
}
async function claimInitialAdminPasscode(passcode) {
  if (process.env.ADMIN_PASSCODE?.trim()) return false;
  if (!passcode || passcode.length < 8 || passcode.length > 128) return false;
  const hash = hashPasscode(passcode);
  return insertMetaOnce(ADMIN_META_KEY, hash);
}
async function verifyAdminPasscode(passcode) {
  if (!passcode || typeof passcode !== "string") return false;
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return safeCompareStrings(passcode, envPass);
  }
  const hash = await getMeta(ADMIN_META_KEY);
  if (!hash) return false;
  return verifyScryptHash(passcode, hash);
}
function issueAdminToken() {
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ role: "admin", exp })).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifyAdminToken(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  if (!safeCompareStrings(sig, expectedSig)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return parsed.role === "admin" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}
function requireAdminAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match || !verifyAdminToken(match[1].trim())) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

// src/server/push.ts
import webpush from "web-push";
var configured = false;
function isPushConfigured() {
  return Boolean(
    process.env.VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim()
  );
}
function getVapidPublicKey() {
  return process.env.VAPID_PUBLIC_KEY?.trim() || null;
}
function ensureConfigured() {
  if (configured) return true;
  const pub = process.env.VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!pub || !priv) return false;
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:notifications@KoliDZ.local";
  webpush.setVapidDetails(subject, pub, priv);
  configured = true;
  return true;
}
async function notifyTrackingUpdate(trackingNumber, payload) {
  if (!ensureConfigured()) return 0;
  const subs = await getSubscriptionsForTracking(trackingNumber);
  if (subs.length === 0) return 0;
  let sent = 0;
  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    trackingNumber,
    statusKey: payload.statusKey,
    url: "/"
  });
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth }
          },
          body
        );
        sent++;
      } catch (err) {
        const statusCode = err?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await deletePushSubscription(sub.endpoint);
        }
      }
    })
  );
  return sent;
}

// src/server/trackingProvider.ts
var CACHE_TTL_MS = 60 * 60 * 1e3;
var SHIP24_BASE = "https://api.ship24.com/public/v1";
function getMonthlyLimit() {
  const parsed = Number(process.env.SHIP24_MONTHLY_LIMIT);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 100;
}
function isShip24Configured() {
  return Boolean(process.env.SHIP24_API_KEY?.trim());
}
function mapShip24Milestone(milestone, description = "") {
  const m = milestone.toLowerCase();
  const d = description.toLowerCase();
  if (m === "delivered" || d.includes("delivered")) {
    return { statusKey: "delivered", stage: "delivered" };
  }
  if (m === "out_for_delivery" || d.includes("out for delivery")) {
    return { statusKey: "out_for_delivery", stage: "algeria" };
  }
  if (m === "available_for_pickup" || d.includes("pickup") || d.includes("post office") || d.includes("bureau")) {
    return { statusKey: "post_office_ready", stage: "algeria" };
  }
  if (d.includes("customs") || d.includes("douane") || d.includes("import clearance")) {
    return { statusKey: "customs_clearance", stage: "algeria" };
  }
  if (m === "exception" || m === "failed_attempt") {
    return { statusKey: "exception", stage: "algeria" };
  }
  if (d.includes("algeria") || d.includes("algiers") || d.includes("alg\xE9rie") || d.includes("dz")) {
    return { statusKey: "arrived_algeria", stage: "algeria" };
  }
  if (d.includes("depart") || d.includes("left origin") || d.includes("flight")) {
    return { statusKey: "departed_origin", stage: "transit" };
  }
  if (m === "in_transit") {
    return { statusKey: "in_transit", stage: "transit" };
  }
  if (m === "info_received") {
    return { statusKey: "order_placed", stage: "china" };
  }
  return { statusKey: "warehouse_processing", stage: "china" };
}
function normalizeShip24Events(rawEvents = []) {
  let carrierName = null;
  const events = rawEvents.map((ev, idx) => {
    if (!carrierName && ev.courierCode) {
      carrierName = ev.courierCode.toUpperCase();
    }
    const mapped = mapShip24Milestone(ev.statusMilestone ?? "", ev.status ?? "");
    return {
      id: ev.eventId || `s24-${idx}-${ev.occurrenceDatetime ?? Date.now()}`,
      timestamp: ev.occurrenceDatetime || (/* @__PURE__ */ new Date()).toISOString(),
      statusKey: mapped.statusKey,
      stage: mapped.stage,
      location: ev.location || "\u2014",
      rawDescription: ev.status || ""
    };
  });
  events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return { events, carrierName };
}
async function trackWithProvider(trackingNumber) {
  const apiKey = process.env.SHIP24_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: true,
      source: "demo",
      trackingNumber,
      message: "SHIP24_API_KEY is not configured; using demo mode."
    };
  }
  const cached = await getCachedTracking(trackingNumber);
  if (cached) {
    const ageMs = Date.now() - new Date(cached.last_checked_at).getTime();
    if (ageMs < CACHE_TTL_MS && Array.isArray(cached.events_json) && cached.events_json.length > 0) {
      return {
        ok: true,
        source: "cache",
        trackingNumber,
        statusKey: cached.status_key,
        stage: cached.stage,
        carrierName: cached.carrier_name,
        lastUpdated: cached.raw_updated_at || cached.last_checked_at,
        events: cached.events_json
      };
    }
  }
  const limit = getMonthlyLimit();
  const used = await getMonthlyQuotaUsed();
  if (used >= limit) {
    return {
      ok: true,
      source: "17track_fallback",
      fallbackTo17Track: true,
      trackingNumber,
      message: "Monthly tracking quota reached. Use the 17TRACK fallback widget."
    };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12e3);
  try {
    const endpoint = cached ? `${SHIP24_BASE}/trackers/search/${encodeURIComponent(trackingNumber)}/results` : `${SHIP24_BASE}/trackers/track`;
    const res = await fetch(endpoint, {
      method: cached ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: cached ? void 0 : JSON.stringify({ trackingNumber }),
      signal: controller.signal
    });
    if (res.status === 429 || res.status === 402) {
      return {
        ok: true,
        source: "17track_fallback",
        fallbackTo17Track: true,
        trackingNumber,
        message: "Provider quota exhausted. Use 17TRACK fallback."
      };
    }
    if (!res.ok) {
      if (cached) {
        return {
          ok: true,
          source: "cache",
          trackingNumber,
          statusKey: cached.status_key,
          stage: cached.stage,
          carrierName: cached.carrier_name,
          lastUpdated: cached.raw_updated_at || cached.last_checked_at,
          events: cached.events_json ?? []
        };
      }
      return {
        ok: false,
        source: "17track_fallback",
        fallbackTo17Track: true,
        trackingNumber,
        message: "Unable to fetch live status right now."
      };
    }
    const payload = await res.json();
    await incrementMonthlyQuota(1);
    const tracking = payload.data?.trackings?.[0];
    const { events, carrierName } = normalizeShip24Events(tracking?.events);
    const latest = events[0];
    const mappedShipment = tracking?.shipment?.statusMilestone ? mapShip24Milestone(tracking.shipment.statusMilestone) : { statusKey: "order_placed", stage: "china" };
    const statusKey = latest?.statusKey ?? mappedShipment.statusKey;
    const stage = latest?.stage ?? mappedShipment.stage;
    const rawUpdatedAt = latest?.timestamp ?? (/* @__PURE__ */ new Date()).toISOString();
    await upsertCachedTracking({
      trackingNumber,
      provider: "ship24",
      statusKey,
      stage,
      carrierName,
      events,
      rawUpdatedAt
    });
    return {
      ok: true,
      source: "ship24",
      trackingNumber,
      statusKey,
      stage,
      carrierName,
      lastUpdated: rawUpdatedAt,
      events
    };
  } catch {
    return {
      ok: false,
      source: "17track_fallback",
      fallbackTo17Track: true,
      trackingNumber,
      message: "Live tracking timed out. Try 17TRACK fallback."
    };
  } finally {
    clearTimeout(timeout);
  }
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var isProd = process.env.NODE_ENV === "production";
var port = Number(process.env.PORT) || 3e3;
var host = "0.0.0.0";
var TRACKING_CODE_RE = /^[A-Z0-9-]{6,32}$/;
function isValidHttpsUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}
async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  app.use(express.json({ limit: "100kb" }));
  const dbInitStatus = await initDatabase();
  if (dbInitStatus === "connected") {
    console.log("[db] Connected to PostgreSQL and verified schema.");
  } else if (dbInitStatus === "not_configured") {
    console.log("[db] DATABASE_URL not set \u2014 running cleanly in local/demo mode.");
  } else {
    console.warn("[db] PostgreSQL connection failed \u2014 continuing in demo mode.");
  }
  app.get("/api/config", async (_req, res) => {
    const dbStatus = await checkDatabaseHealth();
    const liveTracking = isShip24Configured();
    const pushNotifications = isPushConfigured() && dbStatus === "connected";
    const adminStatus = await getAdminAuthStatus();
    res.status(200).json({
      mode: liveTracking ? "live" : "demo",
      capabilities: {
        database: dbStatus === "connected",
        liveTracking,
        pushNotifications,
        adminView: adminStatus.configured || adminStatus.needsSetup
      }
    });
  });
  app.get("/api/health", async (_req, res) => {
    const database = await checkDatabaseHealth();
    res.status(200).json({
      ok: true,
      mode: isShip24Configured() ? "live" : "demo",
      database
    });
  });
  app.post("/api/track", async (req, res) => {
    const raw = typeof req.body?.trackingNumber === "string" ? req.body.trackingNumber : "";
    const cleaned = raw.replace(/\s+/g, "").toUpperCase();
    if (!TRACKING_CODE_RE.test(cleaned)) {
      res.status(400).json({ error: "Invalid tracking number format" });
      return;
    }
    const result = await trackWithProvider(cleaned);
    res.status(200).json(result);
  });
  app.get("/api/push/public-key", async (_req, res) => {
    const dbStatus = await checkDatabaseHealth();
    const publicKey = getVapidPublicKey();
    if (!publicKey || !isPushConfigured() || dbStatus !== "connected") {
      res.status(503).json({ enabled: false, error: "Push notifications are not configured" });
      return;
    }
    res.status(200).json({ enabled: true, publicKey });
  });
  app.post("/api/push/subscribe", async (req, res) => {
    if (!isPushConfigured() || await checkDatabaseHealth() !== "connected") {
      res.status(503).json({ error: "Push notifications are not configured" });
      return;
    }
    const sub = req.body?.subscription;
    const rawTracking = typeof req.body?.trackingNumber === "string" ? req.body.trackingNumber : "";
    const trackingNumber = rawTracking.replace(/\s+/g, "").toUpperCase();
    const endpoint = typeof sub?.endpoint === "string" ? sub.endpoint.trim() : "";
    const p256dh = typeof sub?.keys?.p256dh === "string" ? sub.keys.p256dh.trim() : "";
    const auth = typeof sub?.keys?.auth === "string" ? sub.keys.auth.trim() : "";
    if (!isValidHttpsUrl(endpoint) || !p256dh || !auth || !TRACKING_CODE_RE.test(trackingNumber)) {
      res.status(400).json({ error: "Invalid push subscription payload" });
      return;
    }
    await upsertPushSubscription({ endpoint, p256dh, auth, trackingNumber });
    res.status(200).json({ ok: true });
  });
  app.post("/api/push/unsubscribe", async (req, res) => {
    const endpoint = typeof req.body?.endpoint === "string" ? req.body.endpoint.trim() : "";
    if (!isValidHttpsUrl(endpoint)) {
      res.status(400).json({ error: "Invalid endpoint" });
      return;
    }
    await deletePushSubscription(endpoint);
    res.status(200).json({ ok: true });
  });
  app.post("/api/webhooks/ship24", async (req, res) => {
    const webhookSecret = process.env.SHIP24_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      res.status(503).json({ error: "Webhook secret not configured" });
      return;
    }
    const provided = String(req.headers["x-ship24-secret"] || req.headers.authorization || "").replace(
      /^Bearer\s+/i,
      ""
    );
    const bufA = Buffer.from(provided, "utf8");
    const bufB = Buffer.from(webhookSecret, "utf8");
    if (bufA.length !== bufB.length || !crypto2.timingSafeEqual(bufA, bufB)) {
      res.status(401).json({ error: "Unauthorized webhook" });
      return;
    }
    const trackings = Array.isArray(req.body?.trackings) ? req.body.trackings : [];
    for (const item of trackings) {
      const tn = String(item?.tracker?.trackingNumber || "").replace(/\s+/g, "").toUpperCase();
      if (!TRACKING_CODE_RE.test(tn)) continue;
      const prev = await getCachedTracking(tn);
      const { events, carrierName } = normalizeShip24Events(item?.events);
      const latest = events[0];
      const mapped = item?.shipment?.statusMilestone ? mapShip24Milestone(item.shipment.statusMilestone) : { statusKey: "in_transit", stage: "transit" };
      const statusKey = latest?.statusKey ?? mapped.statusKey;
      const stage = latest?.stage ?? mapped.stage;
      await upsertCachedTracking({
        trackingNumber: tn,
        provider: "ship24",
        statusKey,
        stage,
        carrierName,
        events,
        rawUpdatedAt: latest?.timestamp ?? (/* @__PURE__ */ new Date()).toISOString()
      });
      if (!prev || prev.status_key !== statusKey) {
        await notifyTrackingUpdate(tn, {
          title: `KoliDZ \xB7 ${tn}`,
          body: latest?.rawDescription || statusKey,
          statusKey
        });
      }
    }
    res.status(200).json({ ok: true });
  });
  app.get("/api/admin/status", async (_req, res) => {
    const status = await getAdminAuthStatus();
    res.status(200).json(status);
  });
  app.post("/api/admin/setup", async (req, res) => {
    const passcode = typeof req.body?.passcode === "string" ? req.body.passcode.trim() : "";
    if (passcode.length < 8) {
      res.status(400).json({ error: "Passcode must be at least 8 characters" });
      return;
    }
    const claimed = await claimInitialAdminPasscode(passcode);
    if (!claimed) {
      res.status(409).json({ error: "Admin passcode is already configured" });
      return;
    }
    const token = issueAdminToken();
    res.status(200).json({ ok: true, token });
  });
  app.post("/api/admin/login", async (req, res) => {
    const passcode = typeof req.body?.passcode === "string" ? req.body.passcode : "";
    const valid = await verifyAdminPasscode(passcode);
    if (!valid) {
      res.status(401).json({ error: "Invalid passcode" });
      return;
    }
    const token = issueAdminToken();
    res.status(200).json({ ok: true, token });
  });
  app.get("/api/admin/quota", requireAdminAuth, async (_req, res) => {
    const [stats, dbStatus] = await Promise.all([getAdminStats(), checkDatabaseHealth()]);
    const monthlyLimit = getMonthlyLimit();
    res.status(200).json({
      monthKey: stats.monthKey,
      requestsUsed: stats.requestsUsed,
      monthlyLimit,
      remaining: Math.max(0, monthlyLimit - stats.requestsUsed),
      cachedTrackings: stats.cachedCount,
      pushSubscribers: stats.pushCount,
      database: dbStatus,
      liveTrackingEnabled: isShip24Configured(),
      pushEnabled: isPushConfigured()
    });
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(
      __dirname,
      fs.existsSync(path.resolve(__dirname, "../dist/index.html")) ? "../dist" : "dist"
    );
    app.use(
      express.static(distDir, {
        maxAge: "1h",
        index: false
      })
    );
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
  const server = app.listen(port, host, () => {
    console.log(`[server] KoliDZ listening on http://${host}:${port} (${isProd ? "production" : "development"})`);
  });
  const shutdown = async () => {
    server.close();
    await closeDatabase();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
startServer().catch((err) => {
  console.error("[server] Failed to start:", err instanceof Error ? err.message : "Unknown error");
  process.exit(1);
});
