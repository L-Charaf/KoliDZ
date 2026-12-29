import { getDaysSince } from '../i18n';
import { Language, Parcel } from '../types/parcel';

export interface PersonalStats {
  total: number;
  active: number;
  delivered: number;
  archived: number;
  inAlgeria: number;
  staleCount: number;
  aliexpressCount: number;
  temuCount: number;
  avgDeliveryDays: number | null;
}

export interface AchievementBadge {
  id: string;
  title: Record<Language, string>;
  desc: Record<Language, string>;
  unlocked: boolean;
  progress: number; // 0 to 1
}

export function computePersonalStats(parcels: Parcel[], staleAlertDays: number): PersonalStats {
  const realParcels = parcels; // Includes currently loaded list transparently
  let active = 0;
  let delivered = 0;
  let archived = 0;
  let inAlgeria = 0;
  let staleCount = 0;
  let aliexpressCount = 0;
  let temuCount = 0;
  const deliveryDurations: number[] = [];

  for (const p of realParcels) {
    if (p.archived) archived++;
    if (p.store === 'aliexpress') aliexpressCount++;
    if (p.store === 'temu') temuCount++;

    if (p.statusKey === 'delivered') {
      delivered++;
      const orderTime = new Date(p.orderDate).getTime();
      const endTime = new Date(p.lastUpdated).getTime();
      if (!Number.isNaN(orderTime) && !Number.isNaN(endTime) && endTime >= orderTime) {
        deliveryDurations.push(Math.max(1, Math.round((endTime - orderTime) / (1000 * 60 * 60 * 24))));
      }
    } else if (!p.archived) {
      active++;
      if (p.stage === 'algeria') inAlgeria++;
      if (getDaysSince(p.lastUpdated) >= staleAlertDays) staleCount++;
    }
  }

  const avgDeliveryDays =
    deliveryDurations.length > 0
      ? Math.round(deliveryDurations.reduce((a, b) => a + b, 0) / deliveryDurations.length)
      : null;

  return {
    total: realParcels.length,
    active,
    delivered,
    archived,
    inAlgeria,
    staleCount,
    aliexpressCount,
    temuCount,
    avgDeliveryDays,
  };
}

export function computeAchievementBadges(parcels: Parcel[]): AchievementBadge[] {
  const total = parcels.length;
  const delivered = parcels.filter((p) => p.statusKey === 'delivered').length;
  const bothStores =
    parcels.some((p) => p.store === 'aliexpress') && parcels.some((p) => p.store === 'temu');
  const reachedAlgeria = parcels.some((p) => p.stage === 'algeria' || p.stage === 'delivered');
  const patientCount = parcels.some((p) => getDaysSince(p.orderDate) >= 20);
  const archived = parcels.filter((p) => p.archived).length;

  return [
    {
      id: 'first-order',
      title: { ar: 'الطلب الأول', fr: 'Premier colis', en: 'First Order' },
      desc: {
        ar: 'أضف أول رقم تتبع لك.',
        fr: 'Ajoutez votre premier numéro de suivi.',
        en: 'Add your very first tracking number.',
      },
      unlocked: total >= 1,
      progress: Math.min(1, total / 1),
    },
    {
      id: 'algeria-hub',
      title: { ar: 'وصل للجزائر', fr: 'Arrivé en Algérie', en: 'Algeria Arrival' },
      desc: {
        ar: 'تابع طرداً وصل إلى الأراضي الجزائرية.',
        fr: 'Suivez un colis arrivé en Algérie.',
        en: 'Track a parcel that reached Algeria.',
      },
      unlocked: reachedAlgeria,
      progress: reachedAlgeria ? 1 : 0,
    },
    {
      id: 'dual-shopper',
      title: { ar: 'مستكشف المتاجر', fr: 'Explorateur', en: 'Store Explorer' },
      desc: {
        ar: 'أضف طروداً من AliExpress و Temu معاً.',
        fr: 'Suivez à la fois AliExpress et Temu.',
        en: 'Track orders from both AliExpress and Temu.',
      },
      unlocked: bothStores,
      progress: bothStores ? 1 : total > 0 ? 0.5 : 0,
    },
    {
      id: 'patient-pro',
      title: { ar: 'صبر الأبطال', fr: 'Patience d’or', en: 'Patient Shopper' },
      desc: {
        ar: 'تابع شحنة تجاوزت 20 يوماً في الطريق.',
        fr: 'Suivez un colis en route depuis 20 jours.',
        en: 'Track a shipment for 20+ days.',
      },
      unlocked: patientCount,
      progress: patientCount ? 1 : 0,
    },
    {
      id: 'delivered-trio',
      title: { ar: 'ثلاثية الاستلام', fr: 'Trio livré', en: 'Delivered Trio' },
      desc: {
        ar: 'استلم 3 طرود بنجاح.',
        fr: 'Recevez 3 colis avec succès.',
        en: 'Complete 3 delivered parcels.',
      },
      unlocked: delivered >= 3,
      progress: Math.min(1, delivered / 3),
    },
    {
      id: 'organizer',
      title: { ar: 'منظم الأرشيف', fr: 'Archiviste', en: 'Tidy Archive' },
      desc: {
        ar: 'انقل طرداً واحداً على الأقل إلى الأرشيف.',
        fr: 'Archivez au moins un colis.',
        en: 'Archive at least one parcel.',
      },
      unlocked: archived >= 1,
      progress: Math.min(1, archived / 1),
    },
  ];
}
