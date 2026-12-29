import { Language } from '../types/parcel';

export interface DealItem {
  id: string;
  store: 'aliexpress' | 'temu';
  category: Record<Language, string>;
  title: Record<Language, string>;
  description: Record<Language, string>;
  affiliateUrl: string;
}

/**
 * SINGLE config file for the "Deals" section affiliate links.
 * Replace affiliateUrl values with your own real AliExpress / Temu affiliate URLs.
 * Only https:// URLs are opened. No fake prices or invented discounts are stored here.
 */
export const DEALS_CONFIG: DealItem[] = [
  {
    id: 'deal-ae-choice',
    store: 'aliexpress',
    category: {
      ar: 'مختارات',
      fr: 'Sélection',
      en: 'Curated',
    },
    title: {
      ar: 'تصفح عروض AliExpress Choice',
      fr: 'Découvrir AliExpress Choice',
      en: 'Browse AliExpress Choice',
    },
    description: {
      ar: 'شحن مجمّع أسرع ورابط رسمي لتصفح العروض المتاحة للجزائر.',
      fr: 'Expédition regroupée plus rapide vers l’Algérie sur la page officielle.',
      en: 'Official portal for bundled shipping options available to Algeria.',
    },
    affiliateUrl: 'https://www.aliexpress.com/',
  },
  {
    id: 'deal-temu-home',
    store: 'temu',
    category: {
      ar: 'تسوق مباشر',
      fr: 'Boutique directe',
      en: 'Direct Store',
    },
    title: {
      ar: 'تصفح أقسام Temu اليومية',
      fr: 'Explorer les catégories Temu',
      en: 'Explore Temu Categories',
    },
    description: {
      ar: 'الوصول المباشر إلى أحدث الملحقات المنزلية والإلكترونية.',
      fr: 'Accès direct aux accessoires maison et électronique.',
      en: 'Direct link to everyday home and electronics categories.',
    },
    affiliateUrl: 'https://www.temu.com/',
  },
  {
    id: 'deal-ae-tech',
    store: 'aliexpress',
    category: {
      ar: 'إلكترونيات',
      fr: 'Tech',
      en: 'Tech',
    },
    title: {
      ar: 'قسم الكابلات والشواحن السريعة',
      fr: 'Câbles et chargeurs rapides',
      en: 'Fast Chargers & Cables',
    },
    description: {
      ar: 'كابلات وشواحن سريعة وملحقات يومية متوفرة عبر المتجر الرسمي.',
      fr: 'Câbles, chargeurs rapides et accessoires du quotidien sur la boutique officielle.',
      en: 'Everyday fast chargers, cables, and accessories on the official store.',
    },
    affiliateUrl: 'https://www.aliexpress.com/',
  },
  {
    id: 'deal-temu-car',
    store: 'temu',
    category: {
      ar: 'سيارة وأدوات',
      fr: 'Auto & outils',
      en: 'Auto & Tools',
    },
    title: {
      ar: 'ملحقات السيارة والتنظيم العملي',
      fr: 'Accessoires auto et organisation',
      en: 'Car Accessories & Organizers',
    },
    description: {
      ar: 'أدوات تنظيم عملية وإكسسوارات مفيدة للسيارة والمنزل.',
      fr: 'Accessoires pratiques d’organisation pour la voiture et la maison.',
      en: 'Practical storage and organizer accessories for car and home.',
    },
    affiliateUrl: 'https://www.temu.com/',
  },
];

export function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
