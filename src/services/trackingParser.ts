import { StoreType } from '../types/parcel';

export interface DetectedTracking {
  trackingNumber: string;
  suggestedStore?: StoreType;
}

const TRACKING_PATTERNS: RegExp[] = [
  // AliExpress / Cainiao LP numbers
  /\bLP\d{12,18}\b/gi,
  // S10 international postal standard (e.g. RB123456789DZ, UA123456789CN, AE...)
  /\b[A-Z]{2}\d{9}[A-Z]{2}\b/gi,
  // YunExpress (YT...)
  /\bYT\d{14,18}\b/gi,
  // SunYou / AliExpress economy (SY..., SYAE..., SYRM...)
  /\bSY[A-Z0-9]{9,16}\b/gi,
  // Temu tracking references
  /\bTEMU[A-Z0-9]{6,16}\b/gi,
  // Generic alphanumeric carrier codes (e.g. AE..., CN..., 4PX..., UB...)
  /\b(?:AE|CN|UB|UC|UD|UJ|4PX|JNT|SG)[A-Z0-9]{9,18}\b/gi,
  // Long purely numeric tracking numbers (12-20 digits)
  /\b\d{12,20}\b/g,
];

/**
 * Extracts likely parcel tracking numbers from arbitrary pasted order text
 * (AliExpress confirmations, Temu SMS, WhatsApp messages, emails).
 */
export function detectTrackingFromText(raw: string): DetectedTracking[] {
  if (!raw || raw.trim().length < 6) return [];

  const bounded = raw.slice(0, 8000);
  const upper = bounded.toUpperCase();
  const seen = new Set<string>();
  const results: DetectedTracking[] = [];

  const textLower = bounded.toLowerCase();
  const globalStore: StoreType | undefined = textLower.includes('temu')
    ? 'temu'
    : textLower.includes('aliexpress') || textLower.includes('cainiao')
    ? 'aliexpress'
    : undefined;

  for (const regex of TRACKING_PATTERNS) {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(upper)) !== null) {
      const code = match[0].trim();
      if (code.length < 9 || seen.has(code)) continue;
      seen.add(code);

      let suggestedStore = globalStore;
      if (!suggestedStore) {
        if (code.startsWith('LP') || code.startsWith('AE') || code.startsWith('SYAE')) {
          suggestedStore = 'aliexpress';
        } else if (code.startsWith('TEMU') || code.startsWith('YT')) {
          suggestedStore = 'temu';
        }
      }

      results.push({ trackingNumber: code, suggestedStore });
    }
  }

  return results;
}

export function normalizeTrackingCode(input: string): string {
  return input.replace(/\s+/g, '').toUpperCase().slice(0, 32);
}
