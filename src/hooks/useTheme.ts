import { useEffect } from 'react';
import { getAccentPreset } from '../config/theme.config';
import { isRTL } from '../i18n';
import { AppSettings } from '../types/parcel';

/**
 * Syncs theme class (.dark), accent CSS variables, reduced-motion class,
 * and document direction (dir=rtl|ltr) + lang attribute cleanly.
 */
export function useThemeSync(settings: AppSettings) {
  useEffect(() => {
    const root = document.documentElement;
    const preset = getAccentPreset(settings.accent);

    // Direction and language
    const rtl = isRTL(settings.language);
    root.dir = rtl ? 'rtl' : 'ltr';
    root.lang = settings.language;

    // Theme mode (dark / light / auto)
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'auto' && mq.matches);
      root.classList.toggle('dark', dark);
      root.style.setProperty('--accent', preset.hex);
      root.style.setProperty('--accent-strong', preset.strongHex);
      root.style.setProperty('--accent-rgb', preset.rgb);
      root.style.setProperty('--accent-soft', dark ? preset.softDark : preset.softLight);

      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', dark ? '#070b11' : preset.hex);
      }
    };

    applyTheme();
    mq.addEventListener('change', applyTheme);

    // Reduced motion class
    root.classList.toggle('reduce-motion', settings.reducedMotion);

    return () => {
      mq.removeEventListener('change', applyTheme);
    };
  }, [settings.theme, settings.accent, settings.language, settings.reducedMotion]);
}
