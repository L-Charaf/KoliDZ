import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Image as ImageIcon, QrCode, Share2, X } from 'lucide-react';
import { getAccentPreset } from '../../config/theme.config';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { Language, TranslationDict } from '../../i18n';
import {
  downloadDataUrl,
  generateTrackingQrDataUrl,
  renderParcelShareCardDataUrl,
} from '../../services/shareCard';
import { AccentId, Parcel } from '../../types/parcel';

interface ShareParcelModalProps {
  parcel: Parcel;
  lang: Language;
  t: TranslationDict;
  accent: AccentId;
  onClose: () => void;
}

export const ShareParcelModal: React.FC<ShareParcelModalProps> = ({
  parcel,
  lang,
  t,
  accent,
  onClose,
}) => {
  const [tab, setTab] = useState<'card' | 'qr'>('card');
  const [cardUrl, setCardUrl] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEscapeKey(onClose);

  const labels = {
    ar: {
      title: 'مشاركة الطرد',
      cardTab: 'صورة بطاقة',
      qrTab: 'رمز QR',
      download: 'تنزيل الصورة',
      share: 'مشاركة',
      copy: 'نسخ الرقم',
      copied: 'تم النسخ',
      close: 'إغلاق',
      generating: 'جاري التجهيز...',
    },
    fr: {
      title: 'Partager le colis',
      cardTab: 'Carte image',
      qrTab: 'Code QR',
      download: 'Télécharger',
      share: 'Partager',
      copy: 'Copier',
      copied: 'Copié',
      close: 'Fermer',
      generating: 'Génération...',
    },
    en: {
      title: 'Share parcel',
      cardTab: 'Card image',
      qrTab: 'QR code',
      download: 'Download PNG',
      share: 'Share',
      copy: 'Copy code',
      copied: 'Copied',
      close: 'Close',
      generating: 'Generating...',
    },
  }[lang];

  useEffect(() => {
    let active = true;
    const preset = getAccentPreset(accent);
    renderParcelShareCardDataUrl(parcel, lang, t, preset.hex)
      .then((url) => active && setCardUrl(url))
      .catch(() => {});
    generateTrackingQrDataUrl(parcel.trackingNumber)
      .then((url) => active && setQrUrl(url))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [parcel, lang, t, accent]);

  const activeUrl = tab === 'card' ? cardUrl : qrUrl;

  const handleDownload = () => {
    if (!activeUrl) return;
    downloadDataUrl(
      activeUrl,
      `KoliDZ-${tab}-${parcel.trackingNumber}.png`
    );
  };

  const handleNativeShare = async () => {
    if (!activeUrl || !navigator.share) return;
    try {
      const res = await fetch(activeUrl);
      const blob = await res.blob();
      const file = new File([blob], `KoliDZ-${parcel.trackingNumber}.png`, { type: 'image/png' });
      await navigator.share({
        title: t.brand,
        text: parcel.trackingNumber,
        files: [file],
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(parcel.trackingNumber).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const canShareFiles = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="glass-panel-strong w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl animate-sheet-in space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{labels.title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('card')}
            className={`min-h-[40px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              tab === 'card'
                ? 'bg-white dark:bg-slate-800 text-[var(--accent)] shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            {labels.cardTab}
          </button>
          <button
            type="button"
            onClick={() => setTab('qr')}
            className={`min-h-[40px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              tab === 'qr'
                ? 'bg-white dark:bg-slate-800 text-[var(--accent)] shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <QrCode className="w-4 h-4" />
            {labels.qrTab}
          </button>
        </div>

        <div className="rounded-2xl bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-4 flex flex-col items-center justify-center min-h-[220px]">
          {activeUrl ? (
            <img
              src={activeUrl}
              alt={parcel.trackingNumber}
              className={
                tab === 'qr'
                  ? 'w-52 h-52 rounded-2xl bg-white p-2 shadow-sm'
                  : 'w-full rounded-2xl shadow-md'
              }
            />
          ) : (
            <span className="text-sm text-slate-500">{labels.generating}</span>
          )}
          {tab === 'qr' && (
            <div className="flex items-center gap-2 mt-3">
              <span className="font-mono text-xs text-slate-700 dark:text-slate-300" dir="ltr">
                {parcel.trackingNumber}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? labels.copied : labels.copy}
              </button>
            </div>
          )}
        </div>

        <div className="flex gap-2.5 pb-safe">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!activeUrl}
            className="flex-1 min-h-[44px] rounded-2xl bg-[var(--accent)] text-white text-sm font-bold flex items-center justify-center gap-2 hover:opacity-92 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {labels.download}
          </button>
          {canShareFiles && (
            <button
              type="button"
              onClick={handleNativeShare}
              disabled={!activeUrl}
              className="min-h-[44px] px-4 rounded-2xl bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              {labels.share}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
