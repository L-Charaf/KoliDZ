import { AccentId } from '../types/parcel';

export interface AccentPreset {
  id: AccentId;
  label: {
    ar: string;
    fr: string;
    en: string;
  };
  hex: string;
  strongHex: string;
  rgb: string; // space-separated for rgba(var(--accent-rgb) / alpha)
  softLight: string;
  softDark: string;
}

/**
 * Editable accent color presets.
 * Add or modify entries here to customize the accent color picker.
 */
export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'teal',
    label: { ar: 'أخضر زمردي', fr: 'Émeraude', en: 'Emerald' },
    hex: '#0d9488',
    strongHex: '#0f766e',
    rgb: '13 148 136',
    softLight: 'rgba(13, 148, 136, 0.12)',
    softDark: 'rgba(45, 212, 191, 0.15)',
  },
  {
    id: 'cobalt',
    label: { ar: 'أزرق كوبالت', fr: 'Cobalt', en: 'Cobalt' },
    hex: '#2563eb',
    strongHex: '#1d4ed8',
    rgb: '37 99 235',
    softLight: 'rgba(37, 99, 235, 0.12)',
    softDark: 'rgba(96, 165, 250, 0.16)',
  },
  {
    id: 'amber',
    label: { ar: 'عنبر دافئ', fr: 'Ambre', en: 'Amber' },
    hex: '#d97706',
    strongHex: '#b45309',
    rgb: '217 119 6',
    softLight: 'rgba(217, 119, 6, 0.12)',
    softDark: 'rgba(251, 191, 36, 0.16)',
  },
  {
    id: 'violet',
    label: { ar: 'بنفسجي ملكي', fr: 'Violet', en: 'Violet' },
    hex: '#7c3aed',
    strongHex: '#6d28d9',
    rgb: '124 58 237',
    softLight: 'rgba(124, 58, 237, 0.12)',
    softDark: 'rgba(167, 139, 250, 0.16)',
  },
  {
    id: 'rose',
    label: { ar: 'مرجاني', fr: 'Corail', en: 'Coral' },
    hex: '#e11d48',
    strongHex: '#be123c',
    rgb: '225 29 72',
    softLight: 'rgba(225, 29, 72, 0.12)',
    softDark: 'rgba(251, 113, 133, 0.16)',
  },
];

export function getAccentPreset(id: AccentId): AccentPreset {
  return ACCENT_PRESETS.find((p) => p.id === id) ?? ACCENT_PRESETS[0];
}
