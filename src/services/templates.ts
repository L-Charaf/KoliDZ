import { Language, Parcel } from '../types/parcel';
import { formatDaysCount, getDaysSince } from '../i18n';

export interface MessageTemplate {
  id: string;
  audience: 'seller' | 'post_office' | 'dispute';
  title: Record<Language, string>;
  buildBody: (parcel: Parcel, lang: Language) => string;
}

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    id: 'seller-check',
    audience: 'seller',
    title: {
      ar: 'استفسار للبائع عن تأخر الشحنة',
      fr: 'Demande au vendeur (colis retardé)',
      en: 'Ask seller about delayed parcel',
    },
    buildBody: (parcel, lang) => {
      const days = getDaysSince(parcel.orderDate);
      const name = parcel.name;
      if (lang === 'ar') {
        return `مرحباً، أطلب تحديثاً بخصوص طلبي "${name}" (رقم التتبع: ${parcel.trackingNumber}). مرّ ${formatDaysCount(days, 'ar', 'nominative')} منذ الطلب ولا توجد حركة حديثة. يرجى التحقق مع شركة الشحن أو تمديد فترة حماية المشتري. شكراً لك.`;
      }
      if (lang === 'fr') {
        return `Bonjour, je souhaite un point sur ma commande « ${name} » (numéro de suivi : ${parcel.trackingNumber}). Cela fait ${formatDaysCount(days, 'fr')} sans mise à jour récente. Pouvez-vous vérifier auprès du transporteur ou prolonger la protection acheteur ? Merci.`;
      }
      return `Hello, could you check the status of my order "${name}" (tracking: ${parcel.trackingNumber})? It has been ${formatDaysCount(days, 'en')} with no recent scan. Please verify with the carrier or extend buyer protection. Thank you.`;
    },
  },
  {
    id: 'dispute-not-received',
    audience: 'dispute',
    title: {
      ar: 'نموذج فتح نزاع (لم أستلم الطرد)',
      fr: 'Modèle de litige (non reçu)',
      en: 'Dispute message (not received)',
    },
    buildBody: (parcel, lang) => {
      const days = getDaysSince(parcel.orderDate);
      const sinceUpdate = getDaysSince(parcel.lastUpdated);
      const name = parcel.name;
      if (lang === 'ar') {
        return `لم أستلم الطرد "${name}" رغم مرور ${formatDaysCount(days, 'ar', 'nominative')} على الطلب. رقم التتبع: ${parcel.trackingNumber}. آخر تحديث مسجل كان منذ ${formatDaysCount(sinceUpdate, 'ar', 'genitive')}. أطلب استرداد المبلغ لعدم وصول الشحنة خلال المدة المتفق عليها.`;
      }
      if (lang === 'fr') {
        return `Je n’ai toujours pas reçu le colis « ${name} » après ${formatDaysCount(days, 'fr')}. Numéro de suivi : ${parcel.trackingNumber}. La dernière mise à jour remonte à ${formatDaysCount(sinceUpdate, 'fr')}. Je demande un remboursement pour non-réception.`;
      }
      return `I have not received "${name}" after ${formatDaysCount(days, 'en')}. Tracking number: ${parcel.trackingNumber}. The last tracking update was ${formatDaysCount(sinceUpdate, 'en')} ago. I am requesting a refund for non-receipt.`;
    },
  },
  {
    id: 'algerie-poste-inquiry',
    audience: 'post_office',
    title: {
      ar: 'رسالة استفسار لمكتب البريد (Algérie Poste)',
      fr: 'Demande au bureau de poste (Algérie Poste)',
      en: 'Post office inquiry (Algérie Poste)',
    },
    buildBody: (parcel, lang) => {
      const name = parcel.name;
      if (lang === 'ar') {
        return `السلام عليكم، أود الاستفسار عن وصول طرد دولي مسجل باسمي.\nالمنتج: ${name}\nرقم التتبع: ${parcel.trackingNumber}\nيرجى تأكيد ما إذا كان جاهزاً للاستلام في مكتبكم. بارك الله فيكم.`;
      }
      if (lang === 'fr') {
        return `Bonjour, je souhaite savoir si mon colis international est arrivé à votre bureau de poste.\nArticle : ${name}\nNuméro de suivi : ${parcel.trackingNumber}\nMerci de me confirmer s’il est disponible au retrait.`;
      }
      return `Hello, I would like to check if my international parcel has arrived at your post office.\nItem: ${name}\nTracking number: ${parcel.trackingNumber}\nPlease confirm if it is ready for pickup. Thank you.`;
    },
  },
];
