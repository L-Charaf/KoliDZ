import React, { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { Language } from '../../i18n';
import { MESSAGE_TEMPLATES } from '../../services/templates';
import { Parcel } from '../../types/parcel';

interface TemplatesModalProps {
  parcel: Parcel;
  lang: Language;
  onClose: () => void;
}

export const TemplatesModal: React.FC<TemplatesModalProps> = ({ parcel, lang, onClose }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  useEscapeKey(onClose);

  const labels = {
    ar: {
      title: 'قوالب رسائل جاهزة',
      subtitle: 'انسخ الرسالة المناسبة مملوءة تلقائياً برقم تتبع طردك.',
      copy: 'نسخ الرسالة',
      copied: 'تم النسخ',
      close: 'إغلاق',
    },
    fr: {
      title: 'Modèles de messages',
      subtitle: 'Copiez un message prêt à l’emploi avec votre numéro de suivi.',
      copy: 'Copier le message',
      copied: 'Copié',
      close: 'Fermer',
    },
    en: {
      title: 'Message templates',
      subtitle: 'Copy a ready-made message pre-filled with your tracking number.',
      copy: 'Copy message',
      copied: 'Copied',
      close: 'Close',
    },
  }[lang];

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="glass-panel-strong w-full sm:max-w-xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl flex flex-col shadow-2xl animate-sheet-in overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-3 border-b border-slate-200/70 dark:border-slate-800/80">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{labels.title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{labels.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3 pb-safe">
          {MESSAGE_TEMPLATES.map((tpl) => {
            const text = tpl.buildBody(parcel, lang);
            const isCopied = copiedId === tpl.id;
            return (
              <div
                key={tpl.id}
                className="rounded-2xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {tpl.title[lang]}
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleCopy(tpl.id, text)}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {isCopied ? labels.copied : labels.copy}
                  </button>
                </div>
                <p
                  dir="auto"
                  className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line [unicode-bidi:plaintext]"
                >
                  {text}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
