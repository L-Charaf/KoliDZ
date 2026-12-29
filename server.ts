import 'dotenv/config';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  claimInitialAdminPasscode,
  extractBearerToken,
  getAdminAuthStatus,
  issueAdminToken,
  requireAdminAuth,
  revokeAdminToken,
  verifyAdminPasscode,
} from './src/server/adminAuth.js';
import {
  checkDatabaseHealth,
  closeDatabase,
  deletePushSubscription,
  getAdminStats,
  getCachedTracking,
  initDatabase,
  upsertCachedTracking,
  upsertPushSubscription,
} from './src/server/db.js';
import {
  getVapidPublicKey,
  isAllowedPushEndpoint,
  isPushConfigured,
  notifyTrackingUpdate,
} from './src/server/push.js';
import { createRateLimiter } from './src/server/rateLimit.js';
import {
  getMonthlyLimit,
  isTrackingConfigured,
  mapShip24Milestone,
  normalizeShip24Events,
  normalizeTrack17Info,
  trackWithProvider,
  verifyTrack17WebhookSignature,
} from './src/server/trackingProvider.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT) || 3000;
const host = '0.0.0.0';

const TRACKING_CODE_RE = /^[A-Z0-9-]{6,32}$/;
const BASE64_URL_RE = /^[A-Za-z0-9+/=_-]+$/;
const MAX_WEBHOOK_ITEMS = 25;

// Rate limiters protecting tracking quota, admin passcode, push subscriptions, and webhooks
const trackLimiterMinute = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
  message: 'Too many tracking requests. Please wait a minute.',
});
const trackLimiterHour = createRateLimiter({
  windowMs: 60 * 60_000,
  maxRequests: 60,
  message: 'Hourly tracking request limit reached. Try again later.',
});
const adminAuthLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  maxRequests: 8,
  message: 'Too many admin attempts. Please try again later.',
});
const pushLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
  message: 'Too many push subscription requests.',
});
const webhookLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 120,
  message: 'Webhook rate limit exceeded.',
});

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  const isBehindProxy = isProd || process.env.RENDER === 'true';
  const parsedTrustProxy = Number(process.env.TRUST_PROXY);
  const trustProxySetting: boolean | number =
    Number.isInteger(parsedTrustProxy) && parsedTrustProxy >= 0 && parsedTrustProxy <= 3
      ? parsedTrustProxy
      : isBehindProxy
      ? 1
      : false;
  app.set('trust proxy', trustProxySetting);

  // Security headers compatible with standalone PWAs and preview iframes
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com data:",
          "img-src 'self' data: blob:",
          "connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com",
          "worker-src 'self'",
          "manifest-src 'self'",
          "frame-src 'none'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; ')
      );
    }
    next();
  });

  // Same-origin enforcement on state-changing browser API requests when an Origin header is present
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (
      req.method === 'GET' ||
      req.method === 'HEAD' ||
      req.path === '/webhooks/ship24' ||
      req.path === '/webhooks/17track'
    ) {
      next();
      return;
    }
    const origin = req.headers.origin;
    if (!origin) {
      next();
      return;
    }
    const expectedHost = String(
      isBehindProxy ? req.headers['x-forwarded-host'] || req.headers.host || '' : req.headers.host || ''
    )
      .split(',')[0]
      .trim();
    try {
      const originHost = new URL(origin).host;
      if (expectedHost && originHost !== expectedHost) {
        res.status(403).json({ error: 'Cross-origin request rejected' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid Origin header' });
      return;
    }
    next();
  });

  // Capture raw JSON body bytes for webhook HMAC/SHA-256 signature verification
  app.use(
    express.json({
      limit: '100kb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  // Return clean JSON errors on malformed or oversized request bodies (never HTML stack traces)
  app.use((err: { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({ error: 'Request payload too large' });
      return;
    }
    if (err instanceof SyntaxError && (err.status === 400 || err.type === 'entity.parse.failed')) {
      res.status(400).json({ error: 'Invalid JSON payload' });
      return;
    }
    next(err);
  });

  const dbInitStatus = await initDatabase();
  if (dbInitStatus === 'connected') {
    console.log('[db] Connected to PostgreSQL and verified schema.');
  } else if (dbInitStatus === 'not_configured') {
    console.log('[db] DATABASE_URL not set — running cleanly in local-only mode.');
  } else {
    console.warn('[db] PostgreSQL connection failed — continuing in local-only mode.');
  }

  // Public runtime capability flags (booleans only — never exposes secret values or provider brands)
  app.get('/api/config', async (_req: Request, res: Response) => {
    const dbStatus = await checkDatabaseHealth();
    const liveTracking = isTrackingConfigured();
    const pushNotifications = isPushConfigured() && dbStatus === 'connected';
    const adminStatus = await getAdminAuthStatus();

    res.status(200).json({
      mode: liveTracking ? 'live' : 'offline',
      capabilities: {
        database: dbStatus === 'connected',
        liveTracking,
        pushNotifications,
        adminView: adminStatus.configured || adminStatus.needsSetup,
      },
    });
  });

  // Health endpoint for Render health checks
  app.get('/api/health', async (_req: Request, res: Response) => {
    const database = await checkDatabaseHealth();
    res.status(200).json({
      ok: true,
      mode: isTrackingConfigured() ? 'live' : 'offline',
      database,
    });
  });

  // --- Tracking API (Unified server-side adapter + Postgres cache + quota guard) ---
  app.post('/api/track', trackLimiterMinute, trackLimiterHour, async (req: Request, res: Response) => {
    const raw = typeof req.body?.trackingNumber === 'string' ? req.body.trackingNumber : '';
    const cleaned = raw.replace(/\s+/g, '').toUpperCase();
    if (!TRACKING_CODE_RE.test(cleaned)) {
      res.status(400).json({ error: 'Invalid tracking number format' });
      return;
    }

    try {
      const result = await trackWithProvider(cleaned);
      res.status(200).json(result);
    } catch {
      res.status(503).json({ ok: false, error: 'Tracking service temporarily unavailable' });
    }
  });

  // --- Web Push Subscriptions (Free VAPID Keys, allowlisted push hosts only) ---
  app.get('/api/push/public-key', async (_req: Request, res: Response) => {
    const dbStatus = await checkDatabaseHealth();
    const publicKey = getVapidPublicKey();
    if (!publicKey || !isPushConfigured() || dbStatus !== 'connected') {
      res.status(503).json({ enabled: false, error: 'Push notifications are not configured' });
      return;
    }
    res.status(200).json({ enabled: true, publicKey });
  });

  app.post('/api/push/subscribe', pushLimiter, async (req: Request, res: Response) => {
    if (!isPushConfigured() || (await checkDatabaseHealth()) !== 'connected') {
      res.status(503).json({ error: 'Push notifications are not configured' });
      return;
    }

    const sub = req.body?.subscription;
    const rawTracking = typeof req.body?.trackingNumber === 'string' ? req.body.trackingNumber : '';
    const trackingNumber = rawTracking.replace(/\s+/g, '').toUpperCase();
    const endpoint = typeof sub?.endpoint === 'string' ? sub.endpoint.trim() : '';
    const p256dh = typeof sub?.keys?.p256dh === 'string' ? sub.keys.p256dh.trim() : '';
    const auth = typeof sub?.keys?.auth === 'string' ? sub.keys.auth.trim() : '';

    if (
      !isAllowedPushEndpoint(endpoint) ||
      p256dh.length < 40 ||
      p256dh.length > 200 ||
      !BASE64_URL_RE.test(p256dh) ||
      auth.length < 12 ||
      auth.length > 100 ||
      !BASE64_URL_RE.test(auth) ||
      !TRACKING_CODE_RE.test(trackingNumber)
    ) {
      res.status(400).json({ error: 'Invalid push subscription payload' });
      return;
    }

    try {
      await upsertPushSubscription({ endpoint, p256dh, auth, trackingNumber });
      res.status(200).json({ ok: true });
    } catch {
      res.status(503).json({ error: 'Unable to save push subscription' });
    }
  });

  app.post('/api/push/unsubscribe', pushLimiter, async (req: Request, res: Response) => {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
    const auth = typeof req.body?.auth === 'string' ? req.body.auth.trim() : '';
    if (
      !isAllowedPushEndpoint(endpoint) ||
      auth.length < 12 ||
      auth.length > 100 ||
      !BASE64_URL_RE.test(auth)
    ) {
      res.status(400).json({ error: 'Invalid unsubscribe payload' });
      return;
    }
    try {
      await deletePushSubscription(endpoint, auth);
      res.status(200).json({ ok: true });
    } catch {
      res.status(200).json({ ok: true });
    }
  });

  // --- 17TRACK Webhook Listener (Official v2.2 sign = SHA256(rawBody + "/" + TRACK17_API_KEY)) ---
  app.post('/api/webhooks/17track', webhookLimiter, async (req: Request, res: Response) => {
    const apiKey = process.env.TRACK17_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({ error: 'Tracking webhook is not configured' });
      return;
    }

    const rawSignHeader = req.headers['sign'];
    const incomingSign = typeof rawSignHeader === 'string' ? rawSignHeader : '';
    const rawBody = (req as Request & { rawBody?: string }).rawBody ?? '';
    if (!verifyTrack17WebhookSignature(rawBody, incomingSign, apiKey)) {
      res.status(401).json({ error: 'Unauthorized webhook' });
      return;
    }

    const eventType = typeof req.body?.event === 'string' ? req.body.event : '';
    if (eventType && eventType !== 'TRACKING_UPDATED') {
      res.status(200).json({ ok: true });
      return;
    }

    const data = req.body?.data;
    const tn = String(data?.number || '')
      .replace(/\s+/g, '')
      .toUpperCase();
    if (!TRACKING_CODE_RE.test(tn)) {
      res.status(200).json({ ok: true });
      return;
    }

    try {
      const prev = await getCachedTracking(tn);
      const { events, carrierName, statusKey, stage } = normalizeTrack17Info(data?.track_info);
      const latest = events[0];

      await upsertCachedTracking({
        trackingNumber: tn,
        provider: '17track',
        statusKey,
        stage,
        carrierName,
        events,
        rawUpdatedAt: latest?.timestamp ?? new Date().toISOString(),
      });

      if (!prev || prev.status_key !== statusKey) {
        await notifyTrackingUpdate(tn, {
          title: `KoliDZ · ${tn}`,
          body: latest?.rawDescription || statusKey,
          statusKey,
        });
      }

      res.status(200).json({ ok: true });
    } catch {
      res.status(503).json({ error: 'Webhook processing temporarily unavailable' });
    }
  });

  // --- Ship24 Webhook Listener (Triggers Web Push on status change when Ship24 is active) ---
  app.post('/api/webhooks/ship24', webhookLimiter, async (req: Request, res: Response) => {
    const webhookSecret = process.env.SHIP24_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      res.status(503).json({ error: 'Webhook secret not configured' });
      return;
    }

    const rawSecretHeader = req.headers['x-ship24-secret'];
    const rawAuthHeader = req.headers.authorization;
    const providedRaw =
      typeof rawSecretHeader === 'string'
        ? rawSecretHeader
        : typeof rawAuthHeader === 'string'
        ? rawAuthHeader
        : '';
    const provided = providedRaw.replace(/^Bearer\s+/i, '').trim();
    const bufA = Buffer.from(provided, 'utf8');
    const bufB = Buffer.from(webhookSecret, 'utf8');
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      res.status(401).json({ error: 'Unauthorized webhook' });
      return;
    }

    const trackings = Array.isArray(req.body?.trackings)
      ? req.body.trackings.slice(0, MAX_WEBHOOK_ITEMS)
      : [];
    try {
      for (const item of trackings) {
        if (!item || typeof item !== 'object') continue;
        const tn = String(item?.tracker?.trackingNumber || '')
          .replace(/\s+/g, '')
          .toUpperCase();
        if (!TRACKING_CODE_RE.test(tn)) continue;

        const prev = await getCachedTracking(tn);
        const { events, carrierName } = normalizeShip24Events(item?.events);
        const latest = events[0];
        const mapped = item?.shipment?.statusMilestone
          ? mapShip24Milestone(String(item.shipment.statusMilestone))
          : { statusKey: 'in_transit', stage: 'transit' };

        const statusKey = latest?.statusKey ?? mapped.statusKey;
        const stage = latest?.stage ?? mapped.stage;

        await upsertCachedTracking({
          trackingNumber: tn,
          provider: 'ship24',
          statusKey,
          stage,
          carrierName,
          events,
          rawUpdatedAt: latest?.timestamp ?? new Date().toISOString(),
        });

        if (!prev || prev.status_key !== statusKey) {
          await notifyTrackingUpdate(tn, {
            title: `KoliDZ · ${tn}`,
            body: latest?.rawDescription || statusKey,
            statusKey,
          });
        }
      }

      res.status(200).json({ ok: true });
    } catch {
      res.status(503).json({ error: 'Webhook processing temporarily unavailable' });
    }
  });

  // --- Password-Protected Admin Quota View ---
  app.get('/api/admin/status', async (_req: Request, res: Response) => {
    const status = await getAdminAuthStatus();
    res.status(200).json(status);
  });

  app.post('/api/admin/setup', adminAuthLimiter, async (req: Request, res: Response) => {
    if (isProd) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ error: 'Passcode must be between 8 and 128 characters' });
      return;
    }
    const claimed = await claimInitialAdminPasscode(passcode);
    if (!claimed) {
      res.status(409).json({ error: 'Admin passcode is already configured' });
      return;
    }
    const token = issueAdminToken();
    res.status(200).json({ ok: true, token });
  });

  app.post('/api/admin/login', adminAuthLimiter, async (req: Request, res: Response) => {
    if (isProd && !process.env.ADMIN_PASSCODE?.trim()) {
      res.status(503).json({ error: 'Admin access is not configured' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const valid = await verifyAdminPasscode(passcode);
    if (!valid) {
      res.status(401).json({ error: 'Invalid passcode' });
      return;
    }
    const token = issueAdminToken();
    res.status(200).json({ ok: true, token });
  });

  app.post('/api/admin/logout', requireAdminAuth, (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) revokeAdminToken(token);
    res.status(200).json({ ok: true });
  });

  app.get('/api/admin/quota', requireAdminAuth, async (_req: Request, res: Response) => {
    if (isProd && !process.env.ADMIN_PASSCODE?.trim()) {
      res.status(503).json({ error: 'Admin access is not configured' });
      return;
    }
    try {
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
        liveTrackingEnabled: isTrackingConfigured(),
        pushEnabled: isPushConfigured(),
      });
    } catch {
      res.status(503).json({ error: 'Unable to fetch quota stats' });
    }
  });

  // Catch unknown API routes cleanly with JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(
      __dirname,
      fs.existsSync(path.resolve(__dirname, '../dist/index.html')) ? '../dist' : 'dist'
    );
    app.use(
      express.static(distDir, {
        maxAge: '1h',
        index: false,
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(port, host, () => {
    console.log(`[server] KoliDZ listening on http://${host}:${port} (${isProd ? 'production' : 'development'})`);
  });

  const shutdown = async () => {
    server.close();
    await closeDatabase();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('[server] Failed to start:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
