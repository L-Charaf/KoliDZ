function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

export async function subscribeParcelPush(
  trackingNumber: string
): Promise<{ ok: true } | { ok: false; reason: 'unsupported' | 'denied' | 'disabled' | 'error' }> {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    typeof Notification === 'undefined'
  ) {
    return { ok: false, reason: 'unsupported' };
  }

  try {
    const keyRes = await fetch('/api/push/public-key', { cache: 'no-store' });
    if (!keyRes.ok) return { ok: false, reason: 'disabled' };
    const { publicKey } = (await keyRes.json()) as { publicKey?: string };
    if (!publicKey) return { ok: false, reason: 'disabled' };

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return { ok: false, reason: 'denied' };

    // Reuse the single unified PWA service worker (which imports /push-sw.js via Workbox)
    // so enabling push never replaces offline caching.
    const registration = await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });
    }

    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trackingNumber, subscription: subscription.toJSON() }),
    });

    return res.ok ? { ok: true } : { ok: false, reason: 'error' };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

export async function unsubscribeParcelPush(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return true;

    const subJson = subscription.toJSON();
    await fetch('/api/push/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        endpoint: subscription.endpoint,
        auth: subJson.keys?.auth,
      }),
    }).catch(() => {});

    await subscription.unsubscribe().catch(() => {});
    return true;
  } catch {
    return false;
  }
}
