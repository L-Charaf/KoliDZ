/**
 * Central application configuration & feature flags.
 * Edit this file to toggle capabilities across stages without touching UI code.
 */
export const APP_CONFIG = {
  brandName: {
    ar: 'كولي ديزاد',
    fr: 'KoliDZ',
    en: 'KoliDZ',
  },
  credit: 'Made by Charaf_Dev',
  stage: 3,
  staleAlertDays: 10,
  defaultLanguage: 'ar' as const,
  defaultTheme: 'dark' as const,
  defaultAccent: 'teal' as const,
  storageKeys: {
    parcels: 'KoliDZ_parcels_v1',
    settings: 'KoliDZ_settings_v1',
    tourSeen: 'KoliDZ_tour_seen_v1',
  },
  features: {
    barcodeScanner: true,
    autoDetectTracking: true,
    photoAttachment: true,
    confettiOnDelivery: true,
    hapticFeedback: true,
    statusGuide: true,
    offlineCache: true,
    liveTracking: true,
    pushNotifications: true,
    disputeTemplates: true,
    dealsSection: true,
    backupExportImport: true,
    buyerProtectionTimer: true,
    shareCardAndQR: true,
    statsAndBadges: true,
    onboardingTour: true,
    adminQuotaView: true,
  },
} as const;
