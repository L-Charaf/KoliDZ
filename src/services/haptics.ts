import { APP_CONFIG } from '../config/app.config';

export type HapticPattern = 'light' | 'medium' | 'success' | 'warning';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 12,
  medium: 22,
  success: [16, 40, 26],
  warning: [30, 35, 30],
};

export function triggerHaptic(pattern: HapticPattern = 'light', enabled = true): void {
  if (!enabled || !APP_CONFIG.features.hapticFeedback) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(PATTERNS[pattern]);
  } catch {
    // Some browsers silently block vibration
  }
}
