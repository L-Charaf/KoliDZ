import { Language } from '../types/parcel';
import { ar, TranslationDict } from './ar';
import { en } from './en';
import { fr } from './fr';

const DICTS: Record<Language, TranslationDict> = { ar, fr, en };

const PLURAL_RULES: Record<Language, Intl.PluralRules> = {
  ar: new Intl.PluralRules('ar'),
  fr: new Intl.PluralRules('fr'),
  en: new Intl.PluralRules('en'),
};

export function getTranslations(lang: Language): TranslationDict {
  return DICTS[lang] ?? ar;
}

export function isRTL(lang: Language): boolean {
  return lang === 'ar';
}

export function formatShortDate(iso: string, lang: Language): string {
  const locale = lang === 'ar' ? 'ar-DZ' : lang === 'fr' ? 'fr-DZ' : 'en-GB';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function formatDateTime(iso: string, lang: Language): string {
  const locale = lang === 'ar' ? 'ar-DZ' : lang === 'fr' ? 'fr-DZ' : 'en-GB';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export function getDaysSince(iso: string): number {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return 0;
  const diff = Date.now() - then;
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

/**
 * Formats a duration count of days using Intl.PluralRules.
 * Arabic examples: أقل من يوم، يوم واحد، يومان، 3 أيام، 11 يوماً، 100 يوم.
 */
export function formatDaysCount(days: number, lang: Language, caseForm: 'nominative' | 'genitive' = 'nominative'): string {
  const n = Math.max(0, Math.floor(days));
  const category = PLURAL_RULES[lang].select(n);

  if (lang === 'ar') {
    if (category === 'zero') return 'أقل من يوم';
    if (category === 'one') return 'يوم واحد';
    if (category === 'two') return caseForm === 'genitive' ? 'يومين' : 'يومان';
    if (category === 'few') return `${n} أيام`;
    if (category === 'many') return `${n} يوماً`;
    return `${n} يوم`;
  }

  if (lang === 'fr') {
    return category === 'one' ? `${n} jour` : `${n} jours`;
  }

  return category === 'one' ? `${n} day` : `${n} days`;
}

/**
 * Formats "X days on the way" cleanly with locale plural rules.
 */
export function formatDaysOnWay(days: number, lang: Language): string {
  const n = Math.max(0, Math.floor(days));
  if (lang === 'ar') {
    if (n === 0) return 'اليوم الأول في الطريق';
    return `${formatDaysCount(n, 'ar', 'nominative')} في الطريق`;
  }
  if (lang === 'fr') {
    return `${formatDaysCount(n, 'fr')} en route`;
  }
  return `${formatDaysCount(n, 'en')} on the way`;
}

/**
 * Formats the stale alert ("No update for X days") cleanly with Intl.PluralRules.
 * Arabic examples: منذ يوم واحد، منذ يومين، منذ 3 أيام، منذ 11 يوماً، منذ 100 يوم.
 */
export function formatNoUpdateAlert(days: number, lang: Language): string {
  const n = Math.max(0, Math.floor(days));
  if (lang === 'ar') {
    if (n === 0) return 'لا يوجد تحديث اليوم';
    return `لا يوجد تحديث منذ ${formatDaysCount(n, 'ar', 'genitive')}`;
  }
  if (lang === 'fr') {
    return `Aucune mise à jour depuis ${formatDaysCount(n, 'fr')}`;
  }
  return `No update for ${formatDaysCount(n, 'en')}`;
}

/**
 * Formats relative past dates using Intl.PluralRules.
 * Arabic examples: اليوم، أمس، منذ يومين، منذ 3 أيام، منذ 11 يوماً، منذ 100 يوم.
 */
export function formatRelativeDay(iso: string, lang: Language, t: TranslationDict): string {
  const days = getDaysSince(iso);
  if (days === 0) return t.card.today;
  if (days === 1) return t.card.yesterday;

  if (lang === 'ar') {
    return `منذ ${formatDaysCount(days, 'ar', 'genitive')}`;
  }
  if (lang === 'fr') {
    return `il y a ${formatDaysCount(days, 'fr')}`;
  }
  return `${formatDaysCount(days, 'en')} ago`;
}

export type { Language, TranslationDict };
