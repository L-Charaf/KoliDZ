import net from 'net';
import { Request, Response, NextFunction } from 'express';

interface RateBucket {
  timestamps: number[];
}

const MAX_TRACKED_IPS = 10_000;

function normalizeIp(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('::ffff:')) {
    const v4 = trimmed.slice(7);
    if (net.isIP(v4) === 4) return v4;
  }
  return trimmed;
}

/**
 * Resolves the real client IP safely:
 * - On Render (RENDER=true), prefers Render/Cloudflare's overwritten single-value
 *   edge headers (`true-client-ip` / `cf-connecting-ip`) when valid IPs.
 * - Otherwise relies on Express `req.ip` governed by bounded `trust proxy = 1`
 *   (walks from the right so client-prepended X-Forwarded-For spoofs are ignored).
 */
export function getClientIp(req: Request): string {
  if (process.env.RENDER === 'true') {
    for (const header of ['true-client-ip', 'cf-connecting-ip'] as const) {
      const val = req.headers[header];
      if (typeof val === 'string') {
        const candidate = normalizeIp(val);
        if (net.isIP(candidate) !== 0) return candidate.slice(0, 64);
      }
    }
  }
  const fallback = req.ip || req.socket.remoteAddress || 'unknown';
  return normalizeIp(String(fallback)).slice(0, 64);
}

/**
 * Lightweight, dependency-free in-memory sliding-window rate limiter.
 * Keyed by resolved client IP.
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  message?: string;
}) {
  const buckets = new Map<string, RateBucket>();

  // Periodic cleanup to keep memory flat on free-tier hosting.
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - options.windowMs;
    for (const [key, bucket] of buckets.entries()) {
      const kept = bucket.timestamps.filter((ts) => ts > cutoff);
      if (kept.length === 0) {
        buckets.delete(key);
      } else {
        bucket.timestamps = kept;
      }
    }
  }, Math.min(options.windowMs, 60_000));
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const key = getClientIp(req);

    if (buckets.size >= MAX_TRACKED_IPS && !buckets.has(key)) {
      // Evict oldest key to prevent unbounded memory growth under IP flooding.
      const oldestKey = buckets.keys().next().value;
      if (oldestKey) buckets.delete(oldestKey);
    }

    const bucket = buckets.get(key) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

    if (bucket.timestamps.length >= options.maxRequests) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((bucket.timestamps[0] + options.windowMs - now) / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: options.message || 'Too many requests. Please try again later.',
      });
      return;
    }

    bucket.timestamps.push(now);
    buckets.set(key, bucket);
    next();
  };
}
