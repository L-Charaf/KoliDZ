import crypto from 'crypto';
import {
  getCachedTracking,
  getMonthlyQuotaUsed,
  incrementMonthlyQuota,
  upsertCachedTracking,
} from './db.js';

export type TrackingProviderId = '17track' | 'ship24' | 'cainiao';

export type ServerStatusKey =
  | 'order_placed'
  | 'warehouse_processing'
  | 'departed_origin'
  | 'in_transit'
  | 'arrived_algeria'
  | 'customs_clearance'
  | 'post_office_ready'
  | 'out_for_delivery'
  | 'delivered'
  | 'exception';

export type ServerJourneyStage = 'china' | 'transit' | 'algeria' | 'delivered';

export interface NormalizedEvent {
  id: string;
  timestamp: string;
  statusKey: ServerStatusKey;
  stage: ServerJourneyStage;
  location: string;
  rawDescription: string;
}

export interface TrackResponse {
  ok: boolean;
  status: 'updated' | 'cached' | 'quota_exceeded' | 'unconfigured' | 'unavailable';
  quotaExceeded?: boolean;
  trackingNumber: string;
  nextTrackingNumber?: string | null;
  nextCarrierName?: string | null;
  statusKey?: ServerStatusKey;
  stage?: ServerJourneyStage;
  carrierName?: string | null;
  lastUpdated?: string | null;
  events?: NormalizedEvent[];
  message?: string;
}

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour cache
const TRACK17_BASE = 'https://api.17track.net/track/v2.2';
const SHIP24_BASE = 'https://api.ship24.com/public/v1';
const CAINIAO_BASE = 'https://global.cainiao.com/global/detail.json';

const TRACK17_ERR_ALREADY_REGISTERED = -18019901;
const TRACK17_ERR_NOT_REGISTERED = -18019902;
const TRACK17_ERR_QUOTA_EXHAUSTED = -18019908;

export function getActiveTrackingProvider(): TrackingProviderId {
  const raw = (process.env.TRACKING_PROVIDER || 'cainiao').trim().toLowerCase();
  if (raw === '17track') return '17track';
  if (raw === 'ship24') return 'ship24';
  return 'cainiao';
}

export function getMonthlyLimit(provider = getActiveTrackingProvider()): number {
  const raw =
    provider === 'ship24'
      ? process.env.SHIP24_MONTHLY_LIMIT
      : process.env.TRACK17_MONTHLY_LIMIT || process.env.SHIP24_MONTHLY_LIMIT;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 100;
}

export function isTrack17Configured(): boolean {
  return Boolean(process.env.TRACK17_API_KEY?.trim());
}

export function isShip24Configured(): boolean {
  return Boolean(process.env.SHIP24_API_KEY?.trim());
}

export function isTrackingConfigured(): boolean {
  return true;
}

function clampString(val: unknown, max: number): string {
  return typeof val === 'string' ? val.trim().slice(0, max) : '';
}

function normalizeIsoTimestamp(raw: unknown): string {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return new Date(raw).toISOString();
  }
  const ms = typeof raw === 'string' ? new Date(raw).getTime() : NaN;
  return Number.isNaN(ms) ? new Date().toISOString() : new Date(ms).toISOString();
}

function detectNextCarrier(code: string): string {
  const upper = code.toUpperCase();
  if (/^E[A-Z]\d{9}DZ$/.test(upper)) return 'EMS / بريد الجزائر';
  if (/^[A-Z]{2}\d{9}DZ$/.test(upper)) return 'بريد الجزائر (Algérie Poste)';
  if (upper.endsWith('SG')) return 'Singapore Post / بريد الجزائر';
  if (upper.endsWith('CN')) return 'China Post / بريد الجزائر';
  if (upper.endsWith('NL')) return 'PostNL / بريد الجزائر';
  return 'الناقل المحلي (الجزائر)';
}

function extractSecondaryCodeFromTexts(primaryCode: string, texts: string[]): string | null {
  const cleanPrimary = primaryCode.replace(/\s+/g, '').toUpperCase();
  const re = /([A-Z]{2}\d{9}[A-Z]{2}|[A-Z0-9]{10,24})/g;
  for (const text of texts) {
    if (!text) continue;
    const upper = text.toUpperCase();
    let match: RegExpExecArray | null;
    while ((match = re.exec(upper)) !== null) {
      const candidate = match[1];
      if (candidate !== cleanPrimary && /[A-Z]/.test(candidate) && /\d{6,}/.test(candidate)) {
        return candidate;
      }
    }
  }
  return null;
}

function inferAlgeriaStageFromText(
  baseStatus: ServerStatusKey,
  baseStage: ServerJourneyStage,
  location: string,
  description: string
): { statusKey: ServerStatusKey; stage: ServerJourneyStage } {
  const text = `${location} ${description}`.toLowerCase();
  if (baseStatus === 'delivered' || baseStatus === 'out_for_delivery' || baseStatus === 'post_office_ready') {
    return { statusKey: baseStatus, stage: baseStage };
  }
  if (text.includes('customs') || text.includes('douane') || text.includes('import clearance')) {
    return { statusKey: 'customs_clearance', stage: 'algeria' };
  }
  if (
    baseStatus === 'in_transit' &&
    (text.includes('algeria') || text.includes('algiers') || text.includes('algérie') || text.includes('oran') || text.includes('constantine'))
  ) {
    return { statusKey: 'arrived_algeria', stage: 'algeria' };
  }
  if (baseStatus === 'in_transit' && (text.includes('depart') || text.includes('left origin') || text.includes('airline') || text.includes('departure country'))) {
    return { statusKey: 'departed_origin', stage: 'transit' };
  }
  return { statusKey: baseStatus, stage: baseStage };
}

export function mapTrack17Status(
  status?: string,
  subStatus = '',
  location = '',
  description = ''
): { statusKey: ServerStatusKey; stage: ServerJourneyStage } {
  const s = (status || '').toLowerCase();
  const sub = (subStatus || '').toLowerCase();

  if (s === 'delivered') return { statusKey: 'delivered', stage: 'delivered' };
  if (s === 'outfordelivery' || sub.includes('outfordelivery')) {
    return { statusKey: 'out_for_delivery', stage: 'algeria' };
  }
  if (s === 'availableforpickup' || sub.includes('pickup')) {
    return { statusKey: 'post_office_ready', stage: 'algeria' };
  }
  if (s === 'deliveryfailure' || s === 'exception' || s === 'expired') {
    return { statusKey: 'exception', stage: 'algeria' };
  }
  if (s === 'inforeceived' || s === 'notfound') {
    return { statusKey: 'order_placed', stage: 'china' };
  }
  if (s === 'intransit') {
    if (sub.includes('pickedup')) return { statusKey: 'warehouse_processing', stage: 'china' };
    if (sub.includes('customs')) return { statusKey: 'customs_clearance', stage: 'algeria' };
    if (sub.includes('arrival')) {
      return inferAlgeriaStageFromText('in_transit', 'transit', location, description);
    }
    if (sub.includes('departure')) return { statusKey: 'departed_origin', stage: 'transit' };
    return inferAlgeriaStageFromText('in_transit', 'transit', location, description);
  }
  return inferAlgeriaStageFromText('in_transit', 'transit', location, description);
}

export function mapShip24Milestone(milestone: string, description = ''): {
  statusKey: ServerStatusKey;
  stage: ServerJourneyStage;
} {
  const m = milestone.toLowerCase();
  const d = description.toLowerCase();

  if (m === 'delivered' || d.includes('delivered')) {
    return { statusKey: 'delivered', stage: 'delivered' };
  }
  if (m === 'out_for_delivery' || d.includes('out for delivery')) {
    return { statusKey: 'out_for_delivery', stage: 'algeria' };
  }
  if (m === 'available_for_pickup' || d.includes('pickup') || d.includes('post office') || d.includes('bureau')) {
    return { statusKey: 'post_office_ready', stage: 'algeria' };
  }
  if (d.includes('customs') || d.includes('douane') || d.includes('import clearance')) {
    return { statusKey: 'customs_clearance', stage: 'algeria' };
  }
  if (m === 'exception' || m === 'failed_attempt' || d.includes('failed') || d.includes('exception')) {
    return { statusKey: 'exception', stage: 'algeria' };
  }
  if (d.includes('algeria') || d.includes('algiers') || d.includes('algérie') || d.includes('arrive at destination')) {
    return { statusKey: 'arrived_algeria', stage: 'algeria' };
  }
  if (d.includes('depart') || d.includes('left origin') || d.includes('flight') || d.includes('linehaul')) {
    return { statusKey: 'departed_origin', stage: 'transit' };
  }
  if (d.includes('warehouse') || d.includes('sorting') || d.includes('packaged') || d.includes('picked up')) {
    return { statusKey: 'warehouse_processing', stage: 'china' };
  }
  if (m === 'in_transit' || d.includes('transit') || d.includes('hub')) {
    return { statusKey: 'in_transit', stage: 'transit' };
  }
  if (m === 'info_received' || d.includes('order received') || d.includes('information received')) {
    return { statusKey: 'order_placed', stage: 'china' };
  }
  return { statusKey: 'in_transit', stage: 'transit' };
}

// --- Cainiao Direct Public API (Free, No Key Required) ---
interface CainiaoDetailItem {
  time?: number | string;
  timeStr?: string;
  desc?: string;
  standerdDesc?: string;
  status?: string;
  place?: string;
  actionCode?: string;
}

interface CainiaoApiResponse {
  module?: Array<{
    mailNo?: string;
    destMailNo?: string;
    realMailNo?: string;
    transitMailNo?: string;
    originCountry?: string;
    destCountry?: string;
    status?: string;
    statusDesc?: string;
    cpName?: string;
    destCpName?: string;
    detailList?: CainiaoDetailItem[];
  }>;
}

function mapCainiaoAction(actionCode: string, desc: string): {
  statusKey: ServerStatusKey;
  stage: ServerJourneyStage;
} {
  const code = actionCode.toUpperCase();
  const d = desc.toLowerCase();

  if (code === 'SIGNIN' || code === 'DELIVERED' || d.includes('delivered') || d.includes('signed')) {
    return { statusKey: 'delivered', stage: 'delivered' };
  }
  if (code === 'DELIVERING' || d.includes('out for delivery')) {
    return { statusKey: 'out_for_delivery', stage: 'algeria' };
  }
  if (d.includes('pickup') || d.includes('post office') || d.includes('available for collection')) {
    return { statusKey: 'post_office_ready', stage: 'algeria' };
  }
  if (code.includes('CUSTOMS') || d.includes('customs') || d.includes('douane')) {
    return { statusKey: 'customs_clearance', stage: 'algeria' };
  }
  if (code === 'ARRIVE_DEST' || d.includes('arrived at destination') || d.includes('algeria') || d.includes('algiers')) {
    return { statusKey: 'arrived_algeria', stage: 'algeria' };
  }
  if (code === 'DEPART_ORIGIN' || d.includes('departed from departure') || d.includes('left origin') || d.includes('airline')) {
    return { statusKey: 'departed_origin', stage: 'transit' };
  }
  if (code.includes('TRANSIT') || code.includes('HUB') || d.includes('hub') || d.includes('transit')) {
    return { statusKey: 'in_transit', stage: 'transit' };
  }
  if (code.includes('WAREHOUSE') || code.includes('PICKUP') || d.includes('warehouse') || d.includes('sorting')) {
    return { statusKey: 'warehouse_processing', stage: 'china' };
  }
  if (code === 'ORDER_CREATED' || d.includes('information received') || d.includes('order received')) {
    return { statusKey: 'order_placed', stage: 'china' };
  }
  return mapShip24Milestone('', desc);
}

async function trackWithCainiaoDirect(
  trackingNumber: string,
  cached: Awaited<ReturnType<typeof getCachedTracking>>
): Promise<TrackResponse | null> {
  try {
    const url = `${CAINIAO_BASE}?mailNos=${encodeURIComponent(trackingNumber)}&lang=en-US`;
    const res = await fetchJsonWithTimeout(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Referer: 'https://global.cainiao.com/',
      },
    });

    if (!res.ok) return null;

    const payload = (await res.json()) as CainiaoApiResponse;
    const item = payload.module?.[0];
    const detailList = Array.isArray(item?.detailList) ? item.detailList : [];

    if (detailList.length === 0) {
      return null;
    }

    const baseCarrier = clampString(item?.cpName, 60) || 'Cainiao';
    const events: NormalizedEvent[] = detailList.slice(0, 60).map((ev, idx) => {
      const desc = clampString(ev.standerdDesc || ev.desc, 240);
      const location = clampString(ev.place, 120) || '—';
      const actionCode = clampString(ev.actionCode, 40);
      const mapped = mapCainiaoAction(actionCode, `${location} ${desc}`);
      const timestamp = normalizeIsoTimestamp(ev.time ?? ev.timeStr);

      return {
        id: `cn-${idx}-${new Date(timestamp).getTime()}`.slice(0, 64),
        timestamp,
        statusKey: mapped.statusKey,
        stage: mapped.stage,
        location,
        rawDescription: desc,
      };
    });

    events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // Extract secondary / next tracking number (e.g., EMS EY...DZ or Algerie Poste)
    const cleanPrimary = trackingNumber.replace(/\s+/g, '').toUpperCase();
    const rawNext = [item?.destMailNo, item?.realMailNo, item?.transitMailNo]
      .map((v) => clampString(v, 40).replace(/\s+/g, '').toUpperCase())
      .find((v) => v && v !== cleanPrimary);

    const nextTrackingNumber =
      rawNext ||
      extractSecondaryCodeFromTexts(
        cleanPrimary,
        events.map((e) => e.rawDescription)
      );

    const nextCarrierName = nextTrackingNumber
      ? clampString(item?.destCpName, 60) || detectNextCarrier(nextTrackingNumber)
      : null;

    const latest = events[0];
    const statusKey = latest?.statusKey ?? 'in_transit';
    const stage = latest?.stage ?? 'transit';
    const rawUpdatedAt = latest?.timestamp ?? new Date().toISOString();

    if (nextTrackingNumber) {
      events.unshift({
        id: `next-${nextTrackingNumber}`.slice(0, 64),
        timestamp: rawUpdatedAt,
        statusKey,
        stage,
        location: 'الجزائر (DZ)',
        rawDescription: `الكود الموالي (${nextCarrierName}): ${nextTrackingNumber}`,
      });
    }

    const carrierName = nextTrackingNumber
      ? `${baseCarrier} ➔ ${nextCarrierName} (${nextTrackingNumber})`.slice(0, 100)
      : baseCarrier;

    await upsertCachedTracking({
      trackingNumber,
      provider: 'ship24',
      statusKey,
      stage,
      carrierName,
      events,
      rawUpdatedAt,
    }).catch(() => {});

    return {
      ok: true,
      status: 'updated',
      trackingNumber,
      nextTrackingNumber,
      nextCarrierName,
      statusKey,
      stage,
      carrierName,
      lastUpdated: rawUpdatedAt,
      events,
    };
  } catch (err) {
    console.warn('[cainiao] Direct lookup fallback:', err instanceof Error ? err.message : err);
    return cached && Array.isArray(cached.events_json) && cached.events_json.length > 0
      ? cachedToResponse(trackingNumber, cached)
      : null;
  }
}

// --- 17TRACK API v2.2 Types & Normalizer ---
interface Track17Event {
  time_iso?: string;
  time_utc?: string;
  description?: string;
  location?: string;
  stage?: string;
  sub_status?: string;
}

export interface Track17TrackInfo {
  latest_status?: {
    status?: string;
    sub_status?: string;
  };
  tracking?: {
    providers?: Array<{
      provider?: {
        key?: number;
        name?: string;
        alias?: string;
      };
      events?: Track17Event[];
    }>;
  };
}

interface Track17BatchResponse {
  code?: number;
  data?: {
    accepted?: Array<{
      number?: string;
      carrier?: number;
      track_info?: Track17TrackInfo;
    }>;
    rejected?: Array<{
      number?: string;
      error?: { code?: number; message?: string };
    }>;
  };
}

export function normalizeTrack17Info(trackInfo?: Track17TrackInfo | null): {
  events: NormalizedEvent[];
  carrierName: string | null;
  statusKey: ServerStatusKey;
  stage: ServerJourneyStage;
} {
  const providers = Array.isArray(trackInfo?.tracking?.providers) ? trackInfo.tracking.providers : [];
  let carrierName: string | null = null;
  const collected: NormalizedEvent[] = [];

  for (const prov of providers.slice(0, 6)) {
    const provName = clampString(prov?.provider?.alias || prov?.provider?.name, 60);
    if (!carrierName && provName) carrierName = provName;

    const rawEvents = Array.isArray(prov?.events) ? prov.events : [];
    for (let i = 0; i < rawEvents.length && collected.length < 60; i++) {
      const ev = rawEvents[i];
      const location = clampString(ev?.location, 120) || '—';
      const rawDescription = clampString(ev?.description, 240);
      const mapped = mapTrack17Status(
        typeof ev?.stage === 'string' ? ev.stage : '',
        typeof ev?.sub_status === 'string' ? ev.sub_status : '',
        location,
        rawDescription
      );
      const timestamp = normalizeIsoTimestamp(ev?.time_iso || ev?.time_utc);
      collected.push({
        id: `t17-${collected.length}-${new Date(timestamp).getTime()}`.slice(0, 64),
        timestamp,
        statusKey: mapped.statusKey,
        stage: mapped.stage,
        location,
        rawDescription,
      });
    }
  }

  collected.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const latest = collected[0];
  const mappedTop = mapTrack17Status(
    trackInfo?.latest_status?.status,
    trackInfo?.latest_status?.sub_status,
    latest?.location || '',
    latest?.rawDescription || ''
  );

  return {
    events: collected.slice(0, 60),
    carrierName,
    statusKey: trackInfo?.latest_status?.status ? mappedTop.statusKey : latest?.statusKey ?? 'order_placed',
    stage: trackInfo?.latest_status?.status ? mappedTop.stage : latest?.stage ?? 'china',
  };
}

export function verifyTrack17WebhookSignature(rawBody: string, incomingSign: string, apiKey: string): boolean {
  if (!rawBody || !incomingSign || !apiKey) return false;
  const expected = crypto.createHash('sha256').update(`${rawBody}/${apiKey}`).digest('hex');
  const bufA = Buffer.from(expected, 'utf8');
  const bufB = Buffer.from(incomingSign.trim().toLowerCase(), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// --- Ship24 API Types & Normalizer ---
interface Ship24EventPayload {
  eventId?: string;
  occurrenceDatetime?: string;
  status?: string;
  location?: string;
  statusMilestone?: string;
  courierCode?: string;
}

interface Ship24ApiResponse {
  data?: {
    trackings?: Array<{
      tracker?: { trackingNumber?: string };
      shipment?: {
        statusMilestone?: string;
        originCountryCode?: string;
        trackingNumbers?: Array<{ tn?: string }>;
      };
      events?: Ship24EventPayload[];
    }>;
  };
}

export function normalizeShip24Events(rawEvents: Ship24EventPayload[] = []): {
  events: NormalizedEvent[];
  carrierName: string | null;
} {
  if (!Array.isArray(rawEvents)) {
    return { events: [], carrierName: null };
  }
  let carrierName: string | null = null;
  const events: NormalizedEvent[] = rawEvents.slice(0, 60).map((ev, idx) => {
    if (!carrierName && typeof ev?.courierCode === 'string' && ev.courierCode.trim()) {
      carrierName = ev.courierCode.trim().toUpperCase().slice(0, 60);
    }
    const statusText = clampString(ev?.status, 240);
    const mapped = mapShip24Milestone(
      typeof ev?.statusMilestone === 'string' ? ev.statusMilestone : '',
      statusText
    );
    const timestamp = normalizeIsoTimestamp(ev?.occurrenceDatetime);
    return {
      id:
        typeof ev?.eventId === 'string' && ev.eventId.trim()
          ? ev.eventId.slice(0, 64)
          : `s24-${idx}-${Date.now()}`,
      timestamp,
      statusKey: mapped.statusKey,
      stage: mapped.stage,
      location: clampString(ev?.location, 120) || '—',
      rawDescription: statusText,
    };
  });

  events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return { events, carrierName };
}

function cachedToResponse(
  trackingNumber: string,
  cached: NonNullable<Awaited<ReturnType<typeof getCachedTracking>>>,
  overrides?: Partial<TrackResponse>
): TrackResponse {
  return {
    ok: true,
    status: 'cached',
    trackingNumber,
    statusKey: cached.status_key as ServerStatusKey,
    stage: cached.stage as ServerJourneyStage,
    carrierName: cached.carrier_name,
    lastUpdated: cached.raw_updated_at || cached.last_checked_at,
    events: (cached.events_json as NormalizedEvent[]) ?? [],
    ...overrides,
  };
}

function quotaExceededResponse(
  trackingNumber: string,
  cached: Awaited<ReturnType<typeof getCachedTracking>>
): TrackResponse {
  if (cached && Array.isArray(cached.events_json) && cached.events_json.length > 0) {
    return cachedToResponse(trackingNumber, cached, {
      status: 'quota_exceeded',
      quotaExceeded: true,
      message: 'Monthly tracking quota reached. Showing last known status.',
    });
  }
  return {
    ok: true,
    status: 'quota_exceeded',
    quotaExceeded: true,
    trackingNumber,
    message: 'Monthly tracking quota reached. Last known status kept.',
  };
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 12_000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function trackWithTrack17(
  trackingNumber: string,
  cached: Awaited<ReturnType<typeof getCachedTracking>>
): Promise<TrackResponse> {
  const apiKey = process.env.TRACK17_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: true,
      status: 'unconfigured',
      trackingNumber,
      message: 'Live tracking is not configured on the server.',
    };
  }

  const headers = {
    '17token': apiKey,
    'Content-Type': 'application/json',
  };

  try {
    const callGetInfo = async () =>
      fetchJsonWithTimeout(`${TRACK17_BASE}/gettrackinfo`, {
        method: 'POST',
        headers,
        body: JSON.stringify([{ number: trackingNumber }]),
      });

    const callRegister = async () =>
      fetchJsonWithTimeout(`${TRACK17_BASE}/register`, {
        method: 'POST',
        headers,
        body: JSON.stringify([{ number: trackingNumber }]),
      });

    let infoRes: Response;
    if (!cached) {
      const regRes = await callRegister();
      if (regRes.status === 429 || regRes.status === 402) {
        return quotaExceededResponse(trackingNumber, cached);
      }
      if (!regRes.ok) {
        return cached
          ? cachedToResponse(trackingNumber, cached)
          : { ok: false, status: 'unavailable', trackingNumber, message: 'Live tracking temporarily unavailable.' };
      }

      const regBody = (await regRes.json()) as Track17BatchResponse;
      const rejected = regBody.data?.rejected?.[0];
      if (rejected?.error?.code === TRACK17_ERR_QUOTA_EXHAUSTED) {
        return quotaExceededResponse(trackingNumber, cached);
      }
      if (rejected?.error?.code && rejected.error.code !== TRACK17_ERR_ALREADY_REGISTERED) {
        return { ok: false, status: 'unavailable', trackingNumber, message: 'Unable to track this number right now.' };
      }
      if (regBody.data?.accepted && regBody.data.accepted.length > 0) {
        await incrementMonthlyQuota(1).catch(() => {});
      }
    }

    infoRes = await callGetInfo();
    if (infoRes.status === 429 || infoRes.status === 402) {
      return quotaExceededResponse(trackingNumber, cached);
    }
    if (!infoRes.ok) {
      return cached
        ? cachedToResponse(trackingNumber, cached)
        : { ok: false, status: 'unavailable', trackingNumber, message: 'Live tracking temporarily unavailable.' };
    }

    let infoBody = (await infoRes.json()) as Track17BatchResponse;
    const infoRejected = infoBody.data?.rejected?.[0];

    if (infoRejected?.error?.code === TRACK17_ERR_QUOTA_EXHAUSTED) {
      return quotaExceededResponse(trackingNumber, cached);
    }

    if (infoRejected?.error?.code === TRACK17_ERR_NOT_REGISTERED) {
      const regRes = await callRegister();
      if (regRes.ok) {
        const regBody = (await regRes.json()) as Track17BatchResponse;
        if (regBody.data?.rejected?.[0]?.error?.code === TRACK17_ERR_QUOTA_EXHAUSTED) {
          return quotaExceededResponse(trackingNumber, cached);
        }
        if (regBody.data?.accepted && regBody.data.accepted.length > 0) {
          await incrementMonthlyQuota(1).catch(() => {});
        }
        infoRes = await callGetInfo();
        if (infoRes.ok) {
          infoBody = (await infoRes.json()) as Track17BatchResponse;
        }
      }
    }

    const accepted = infoBody.data?.accepted?.[0];
    if (!accepted) {
      return cached
        ? cachedToResponse(trackingNumber, cached)
        : { ok: true, status: 'unavailable', trackingNumber, message: 'No tracking updates yet.' };
    }

    const { events, carrierName, statusKey, stage } = normalizeTrack17Info(accepted.track_info);
    const rawUpdatedAt = events[0]?.timestamp ?? new Date().toISOString();

    await upsertCachedTracking({
      trackingNumber,
      provider: '17track',
      statusKey,
      stage,
      carrierName,
      events,
      rawUpdatedAt,
    }).catch(() => {});

    return {
      ok: true,
      status: 'updated',
      trackingNumber,
      statusKey,
      stage,
      carrierName,
      lastUpdated: rawUpdatedAt,
      events,
    };
  } catch {
    return cached
      ? cachedToResponse(trackingNumber, cached)
      : { ok: false, status: 'unavailable', trackingNumber, message: 'Live tracking temporarily unavailable.' };
  }
}

async function trackWithShip24(
  trackingNumber: string,
  cached: Awaited<ReturnType<typeof getCachedTracking>>
): Promise<TrackResponse> {
  const apiKey = process.env.SHIP24_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: true,
      status: 'unconfigured',
      trackingNumber,
      message: 'Live tracking is not configured on the server.',
    };
  }

  try {
    const endpoint = `${SHIP24_BASE}/trackers/track`;

    const res = await fetchJsonWithTimeout(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        trackingNumber,
        destinationCountryCode: 'DZ',
      }),
    });

    if (res.status === 429 || res.status === 402) {
      return quotaExceededResponse(trackingNumber, cached);
    }

    if (!res.ok) {
      return cached
        ? cachedToResponse(trackingNumber, cached)
        : { ok: false, status: 'unavailable', trackingNumber, message: 'Live tracking temporarily unavailable.' };
    }

    const payload = (await res.json()) as Ship24ApiResponse;
    if (!cached) {
      await incrementMonthlyQuota(1).catch(() => {});
    }

    const tracking = payload.data?.trackings?.[0];
    const { events, carrierName } = normalizeShip24Events(tracking?.events);
    const latest = events[0];
    const mappedShipment = tracking?.shipment?.statusMilestone
      ? mapShip24Milestone(tracking.shipment.statusMilestone)
      : { statusKey: 'order_placed' as ServerStatusKey, stage: 'china' as ServerJourneyStage };

    const statusKey = latest?.statusKey ?? mappedShipment.statusKey;
    const stage = latest?.stage ?? mappedShipment.stage;
    const rawUpdatedAt = latest?.timestamp ?? new Date().toISOString();

    await upsertCachedTracking({
      trackingNumber,
      provider: 'ship24',
      statusKey,
      stage,
      carrierName,
      events,
      rawUpdatedAt,
    }).catch(() => {});

    return {
      ok: true,
      status: 'updated',
      trackingNumber,
      statusKey,
      stage,
      carrierName,
      lastUpdated: rawUpdatedAt,
      events,
    };
  } catch {
    return cached
      ? cachedToResponse(trackingNumber, cached)
      : { ok: false, status: 'unavailable', trackingNumber, message: 'Live tracking temporarily unavailable.' };
  }
}

export async function trackWithProvider(trackingNumber: string): Promise<TrackResponse> {
  const provider = getActiveTrackingProvider();

  let cached = null;
  try {
    cached = await getCachedTracking(trackingNumber);
  } catch {
    cached = null;
  }

  if (cached) {
    const ageMs = Date.now() - new Date(cached.last_checked_at).getTime();
    if (ageMs < CACHE_TTL_MS && Array.isArray(cached.events_json) && cached.events_json.length > 0) {
      return cachedToResponse(trackingNumber, cached);
    }
  }

  // Try Cainiao Direct Public API first (instant, free, extracts secondary EMS/Algerie Poste code)
  const cainiaoResult = await trackWithCainiaoDirect(trackingNumber, cached);
  if (cainiaoResult && cainiaoResult.events && cainiaoResult.events.length > 0) {
    return cainiaoResult;
  }

  if (provider === '17track' && isTrack17Configured()) {
    const limit = getMonthlyLimit('17track');
    const used = await getMonthlyQuotaUsed().catch(() => 0);
    if (used >= limit) return quotaExceededResponse(trackingNumber, cached);
    return trackWithTrack17(trackingNumber, cached);
  }

  if (isShip24Configured()) {
    const limit = getMonthlyLimit('ship24');
    const used = await getMonthlyQuotaUsed().catch(() => 0);
    if (used >= limit) return quotaExceededResponse(trackingNumber, cached);
    return trackWithShip24(trackingNumber, cached);
  }

  return cainiaoResult ?? {
    ok: true,
    status: 'updated',
    trackingNumber,
    statusKey: 'order_placed',
    stage: 'china',
    carrierName: null,
    lastUpdated: new Date().toISOString(),
    events: [],
  };
}
