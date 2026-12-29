import { AppSettings, JourneyStage, Parcel, ParcelStatusKey, StoreType } from '../types/parcel';

export interface KoliDZBackupFile {
  app: 'KoliDZ';
  version: 1;
  exportedAt: string;
  parcels: Parcel[];
  settings?: Partial<AppSettings>;
}

const VALID_STORES = new Set<StoreType>(['aliexpress', 'temu', 'other']);
const VALID_STAGES = new Set<JourneyStage>(['china', 'transit', 'algeria', 'delivered']);
const VALID_STATUSES = new Set<ParcelStatusKey>([
  'order_placed',
  'warehouse_processing',
  'departed_origin',
  'in_transit',
  'arrived_algeria',
  'customs_clearance',
  'post_office_ready',
  'out_for_delivery',
  'delivered',
  'exception',
]);

const MAX_BACKUP_TEXT_BYTES = 5 * 1024 * 1024;
const MAX_BACKUP_PARCELS = 500;
const MAX_PHOTO_DATA_URL_LENGTH = 400_000;

function sanitizePhotoUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  if (
    (raw.startsWith('data:image/jpeg;base64,') || raw.startsWith('data:image/png;base64,')) &&
    raw.length <= MAX_PHOTO_DATA_URL_LENGTH
  ) {
    return raw;
  }
  if (raw.startsWith('/src/assets/images/')) {
    return raw;
  }
  return undefined;
}

export function exportBackupJson(parcels: Parcel[], settings: AppSettings): void {
  const payload: KoliDZBackupFile = {
    app: 'KoliDZ',
    version: 1,
    exportedAt: new Date().toISOString(),
    parcels,
    settings,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `KoliDZ-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeIsoDate(raw: unknown): string {
  if (typeof raw === 'string') {
    const ms = new Date(raw).getTime();
    if (!Number.isNaN(ms)) return new Date(ms).toISOString();
  }
  return new Date().toISOString();
}

function sanitizeEvents(raw: unknown): Parcel['events'] {
  if (!Array.isArray(raw)) return [];
  const valid: Parcel['events'] = [];
  for (const ev of raw.slice(0, 50)) {
    if (!ev || typeof ev !== 'object') continue;
    const obj = ev as Record<string, unknown>;
    const statusKey: ParcelStatusKey = VALID_STATUSES.has(obj.statusKey as ParcelStatusKey)
      ? (obj.statusKey as ParcelStatusKey)
      : 'in_transit';
    const stage: JourneyStage = VALID_STAGES.has(obj.stage as JourneyStage)
      ? (obj.stage as JourneyStage)
      : statusKey === 'delivered'
      ? 'delivered'
      : 'transit';
    valid.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.slice(0, 64) : `evt-${valid.length}-${Date.now()}`,
      timestamp: sanitizeIsoDate(obj.timestamp),
      statusKey,
      stage,
      location: typeof obj.location === 'string' ? obj.location.slice(0, 120) : '—',
      rawDescription: typeof obj.rawDescription === 'string' ? obj.rawDescription.slice(0, 240) : undefined,
    });
  }
  return valid;
}

/**
 * Strictly validates an imported backup file before merging into local device storage.
 */
export function parseBackupFile(rawText: string): { ok: true; parcels: Parcel[] } | { ok: false } {
  try {
    if (typeof rawText !== 'string' || rawText.length > MAX_BACKUP_TEXT_BYTES) {
      return { ok: false };
    }
    const parsed = JSON.parse(rawText) as Partial<KoliDZBackupFile>;
    if (!parsed || !Array.isArray(parsed.parcels)) return { ok: false };

    const validParcels: Parcel[] = [];
    for (const item of parsed.parcels.slice(0, MAX_BACKUP_PARCELS)) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.trackingNumber !== 'string' || typeof item.name !== 'string') continue;

      const tn = item.trackingNumber.trim().toUpperCase().slice(0, 32);
      const name = item.name.trim().slice(0, 120);
      if (!tn || !name) continue;

      const store: StoreType = VALID_STORES.has(item.store) ? item.store : 'other';
      const stage: JourneyStage = VALID_STAGES.has(item.stage) ? item.stage : 'china';
      const statusKey: ParcelStatusKey = VALID_STATUSES.has(item.statusKey)
        ? item.statusKey
        : 'order_placed';

      validParcels.push({
        id: typeof item.id === 'string' && item.id.trim() ? item.id.slice(0, 64) : `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        trackingNumber: tn,
        name,
        store,
        photoUrl: sanitizePhotoUrl(item.photoUrl),
        tags: Array.isArray(item.tags) ? item.tags.filter((t): t is string => typeof t === 'string').map((t) => t.slice(0, 32)).slice(0, 5) : [],
        notes: typeof item.notes === 'string' ? item.notes.slice(0, 1000) : '',
        statusKey,
        stage,
        carrierName: typeof item.carrierName === 'string' ? item.carrierName.slice(0, 80) : undefined,
        orderDate: sanitizeIsoDate(item.orderDate),
        lastUpdated: sanitizeIsoDate(item.lastUpdated),
        events: sanitizeEvents(item.events),
        archived: Boolean(item.archived),
        protectionDays:
          typeof item.protectionDays === 'number' && Number.isFinite(item.protectionDays) && item.protectionDays > 0 && item.protectionDays <= 180
            ? Math.floor(item.protectionDays)
            : undefined,
        createdAt: sanitizeIsoDate(item.createdAt),
      });
    }

    return { ok: true, parcels: validParcels };
  } catch {
    return { ok: false };
  }
}
