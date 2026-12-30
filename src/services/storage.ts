import { APP_CONFIG } from '../config/app.config';
import { supabase } from '../supabase';
import { AppSettings, Parcel } from '../types/parcel';

export const DEFAULT_SETTINGS: AppSettings = {
  language: APP_CONFIG.defaultLanguage,
  theme: APP_CONFIG.defaultTheme,
  accent: APP_CONFIG.defaultAccent,
  reducedMotion: false,
  staleAlertDays: APP_CONFIG.staleAlertDays,
};

export function loadParcels(): Parcel[] | null {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.parcels);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(
      (item): item is Parcel => Boolean(item) && typeof item === 'object' && item.isDemo !== true
    );
  } catch {
    return null;
  }
}

export function saveParcels(parcels: Parcel[]): void {
  try {
    localStorage.setItem(APP_CONFIG.storageKeys.parcels, JSON.stringify(parcels));
  } catch {
    // Gracefully handle quota errors (e.g. very large embedded images)
  }
}

export async function fetchCloudParcels(userId: string): Promise<Parcel[] | null> {
  const { data, error } = await supabase
    .from('parcels')
    .select('id, data, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error || !data) return null;

  return data
    .map((row) => row.data as Parcel)
    .filter((item): item is Parcel => Boolean(item) && typeof item === 'object');
}

export async function upsertCloudParcel(userId: string, parcel: Parcel): Promise<void> {
  await supabase.from('parcels').upsert(
    {
      user_id: userId,
      id: parcel.id,
      data: parcel,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,id' }
  );
}

export async function upsertCloudParcelsBatch(userId: string, parcels: Parcel[]): Promise<void> {
  if (parcels.length === 0) return;
  const rows = parcels.map((parcel) => ({
    user_id: userId,
    id: parcel.id,
    data: parcel,
    updated_at: parcel.lastUpdated || new Date().toISOString(),
  }));

  await supabase.from('parcels').upsert(rows, { onConflict: 'user_id,id' });
}

export async function deleteCloudParcel(userId: string, parcelId: string): Promise<void> {
  await supabase.from('parcels').delete().eq('user_id', userId).eq('id', parcelId);
}

const VALID_LANGS = new Set<AppSettings['language']>(['ar', 'fr', 'en']);
const VALID_THEMES = new Set<AppSettings['theme']>(['dark', 'light', 'auto']);
const VALID_ACCENTS = new Set<AppSettings['accent']>(['teal', 'cobalt', 'amber', 'violet', 'rose']);

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.settings);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS;
    return {
      language: VALID_LANGS.has(parsed.language as AppSettings['language'])
        ? (parsed.language as AppSettings['language'])
        : DEFAULT_SETTINGS.language,
      theme: VALID_THEMES.has(parsed.theme as AppSettings['theme'])
        ? (parsed.theme as AppSettings['theme'])
        : DEFAULT_SETTINGS.theme,
      accent: VALID_ACCENTS.has(parsed.accent as AppSettings['accent'])
        ? (parsed.accent as AppSettings['accent'])
        : DEFAULT_SETTINGS.accent,
      reducedMotion:
        typeof parsed.reducedMotion === 'boolean'
          ? parsed.reducedMotion
          : DEFAULT_SETTINGS.reducedMotion,
      staleAlertDays:
        typeof parsed.staleAlertDays === 'number' &&
        Number.isFinite(parsed.staleAlertDays) &&
        parsed.staleAlertDays >= 1 &&
        parsed.staleAlertDays <= 90
          ? Math.floor(parsed.staleAlertDays)
          : DEFAULT_SETTINGS.staleAlertDays,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(APP_CONFIG.storageKeys.settings, JSON.stringify(settings));
  } catch {
    // Ignore storage write failure
  }
}

/**
 * Compresses a user-selected image file locally on device to a compact JPEG data URL
 * so localStorage remains fast and resilient on budget phones.
 */
export function compressImageFile(file: File, maxDimension = 640, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
