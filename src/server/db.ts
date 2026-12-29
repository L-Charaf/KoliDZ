import { Pool } from 'pg';

export type DatabaseStatus = 'connected' | 'not_configured' | 'error';

export interface CachedTrackingRow {
  tracking_number: string;
  provider: string;
  registered_at: string;
  last_checked_at: string;
  status_key: string;
  stage: string;
  carrier_name: string | null;
  events_json: unknown[];
  raw_updated_at: string | null;
}

export interface PushSubRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  tracking_number: string;
}

let pool: Pool | null = null;
let lastStatus: DatabaseStatus = 'not_configured';

function isLocalDatabaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  } catch {
    return false;
  }
}

export function getPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    lastStatus = 'not_configured';
    return null;
  }

  if (!pool) {
    try {
      pool = new Pool({
        connectionString,
        ssl: isLocalDatabaseUrl(connectionString) ? false : { rejectUnauthorized: true },
        max: 10,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 10_000,
      });

      pool.on('error', () => {
        lastStatus = 'error';
      });
    } catch {
      lastStatus = 'error';
      return null;
    }
  }

  return pool;
}

export function getDatabaseStatus(): DatabaseStatus {
  return lastStatus;
}

export async function checkDatabaseHealth(): Promise<DatabaseStatus> {
  const db = getPool();
  if (!db) {
    lastStatus = 'not_configured';
    return lastStatus;
  }

  try {
    await db.query('SELECT 1');
    lastStatus = 'connected';
    return lastStatus;
  } catch {
    lastStatus = 'error';
    return lastStatus;
  }
}

export async function initDatabase(): Promise<DatabaseStatus> {
  const db = getPool();
  if (!db) {
    lastStatus = 'not_configured';
    return lastStatus;
  }

  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS tracking_cache (
        tracking_number TEXT PRIMARY KEY,
        provider TEXT NOT NULL DEFAULT '17track',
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

    lastStatus = 'connected';
    return lastStatus;
  } catch {
    lastStatus = 'error';
    return lastStatus;
  }
}

export function currentMonthKey(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

export async function getCachedTracking(trackingNumber: string): Promise<CachedTrackingRow | null> {
  const db = getPool();
  if (!db) return null;

  const { rows } = await db.query<CachedTrackingRow>(
    `SELECT tracking_number, provider, registered_at, last_checked_at,
            status_key, stage, carrier_name, events_json, raw_updated_at
     FROM tracking_cache
     WHERE tracking_number = $1
     LIMIT 1`,
    [trackingNumber]
  );
  return rows[0] ?? null;
}

export async function upsertCachedTracking(data: {
  trackingNumber: string;
  provider: string;
  statusKey: string;
  stage: string;
  carrierName?: string | null;
  events: unknown[];
  rawUpdatedAt?: string | null;
}): Promise<void> {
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
      data.rawUpdatedAt ?? null,
    ]
  );
}

export async function getMonthlyQuotaUsed(monthKey = currentMonthKey()): Promise<number> {
  const db = getPool();
  if (!db) return 0;

  const { rows } = await db.query<{ requests_used: number }>(
    `SELECT requests_used FROM quota_usage WHERE month_key = $1 LIMIT 1`,
    [monthKey]
  );
  return Number(rows[0]?.requests_used ?? 0);
}

export async function incrementMonthlyQuota(amount = 1, monthKey = currentMonthKey()): Promise<number> {
  const db = getPool();
  if (!db) return 0;

  const { rows } = await db.query<{ requests_used: number }>(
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

export async function getAdminStats(): Promise<{
  cachedCount: number;
  pushCount: number;
  requestsUsed: number;
  monthKey: string;
}> {
  const monthKey = currentMonthKey();
  const db = getPool();
  if (!db) {
    return { cachedCount: 0, pushCount: 0, requestsUsed: 0, monthKey };
  }

  const [cacheRes, pushRes, quotaUsed] = await Promise.all([
    db.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM tracking_cache'),
    db.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM push_subscriptions'),
    getMonthlyQuotaUsed(monthKey),
  ]);

  return {
    cachedCount: Number(cacheRes.rows[0]?.count ?? 0),
    pushCount: Number(pushRes.rows[0]?.count ?? 0),
    requestsUsed: quotaUsed,
    monthKey,
  };
}

export async function upsertPushSubscription(sub: {
  endpoint: string;
  p256dh: string;
  auth: string;
  trackingNumber: string;
}): Promise<boolean> {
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

export async function deletePushSubscription(endpoint: string, authToken?: string): Promise<boolean> {
  const db = getPool();
  if (!db) return false;

  if (authToken) {
    await db.query(`DELETE FROM push_subscriptions WHERE endpoint = $1 AND auth = $2`, [
      endpoint,
      authToken,
    ]);
  } else {
    await db.query(`DELETE FROM push_subscriptions WHERE endpoint = $1`, [endpoint]);
  }
  return true;
}

export async function getSubscriptionsForTracking(trackingNumber: string): Promise<PushSubRow[]> {
  const db = getPool();
  if (!db) return [];

  const { rows } = await db.query<PushSubRow>(
    `SELECT id::text, endpoint, p256dh, auth, tracking_number
     FROM push_subscriptions
     WHERE tracking_number = $1`,
    [trackingNumber]
  );
  return rows;
}

export async function getMeta(key: string): Promise<string | null> {
  const db = getPool();
  if (!db) return null;

  const { rows } = await db.query<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = $1 LIMIT 1`,
    [key]
  );
  return rows[0]?.value ?? null;
}

/**
 * Atomic insert-only helper (used for one-time admin passcode setup).
 * Returns true if inserted, false if key already exists or DB unavailable.
 */
export async function insertMetaOnce(key: string, value: string): Promise<boolean> {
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

export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
