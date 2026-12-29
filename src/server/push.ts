import { sendNotification, setVapidDetails } from 'web-push';
import { deletePushSubscription, getSubscriptionsForTracking } from './db.js';

let configured = false;
let configFailed = false;

const ALLOWED_PUSH_HOST_SUFFIXES = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  'push.services.mozilla.com',
  'notify.windows.com',
  'push.apple.com',
];

/**
 * Validates that a Web Push endpoint uses HTTPS and targets a known browser push service
 * (blocks loopback, private IPs, and arbitrary internal hosts).
 */
export function isAllowedPushEndpoint(raw: string): boolean {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 2048) return false;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password) return false;
    if (u.port && u.port !== '443') return false;
    const host = u.hostname.toLowerCase();
    return ALLOWED_PUSH_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}

export function isPushConfigured(): boolean {
  if (configFailed) return false;
  return Boolean(
    process.env.VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim()
  );
}

export function getVapidPublicKey(): string | null {
  if (configFailed) return null;
  return process.env.VAPID_PUBLIC_KEY?.trim() || null;
}

function ensureConfigured(): boolean {
  if (configured) return true;
  if (configFailed) return false;
  const pub = process.env.VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!pub || !priv) return false;

  try {
    const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:notifications@KoliDZ.local';
    setVapidDetails(subject, pub, priv);
    configured = true;
    return true;
  } catch {
    configFailed = true;
    return false;
  }
}

export async function notifyTrackingUpdate(
  trackingNumber: string,
  payload: { title: string; body: string; statusKey: string }
): Promise<number> {
  if (!ensureConfigured()) return 0;

  let subs;
  try {
    subs = await getSubscriptionsForTracking(trackingNumber);
  } catch {
    return 0;
  }
  if (subs.length === 0) return 0;

  let sent = 0;
  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    trackingNumber,
    statusKey: payload.statusKey,
    url: '/',
  });

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          body
        );
        sent++;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        // Remove expired or revoked subscriptions cleanly
        if (statusCode === 404 || statusCode === 410) {
          await deletePushSubscription(sub.endpoint).catch(() => {});
        }
      }
    })
  );

  return sent;
}
