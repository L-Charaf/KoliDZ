import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { isRTL, Language } from '../../i18n';

interface OnboardingTourProps {
  lang: Language;
  onClose: () => void;
}

const STEPS: Record<Language, Array<{ title: string; body: string }>> = {
  ar: [
    {
      title: 'أضف طرودك بطريقتك',
      body: 'الصق رقم التتبع، أو نص رسالة AliExpress/Temu الكامل لاكتشاف الرقم تلقائياً، أو امسح الباركود بالكاميرا.',
    },
    {
      title: 'مسار واضح ونصائح عملية',
      body: 'تابع انتقال شحنتك من الصين إلى الجزائر، مع شرح بسيط لكل حالة وما يجب فعله وتنبيه التأخر بعد 10 أيام.',
    },
    {
      title: 'حماية المشتري والقوالب والتذكير',
      body: 'اضبط مدة حماية المشتري، وحمّل تذكير تقويم (.ics)، وانسخ رسائل نزاع أو استفسار جاهزة لمكتب البريد.',
    },
    {
      title: 'خصوصية كاملة وعمل دون إنترنت',
      body: 'جميع طرودك تبقى محفوظة على جهازك فقط. يمكنك تصدير نسخة احتياطية أو مشاركة بطاقة/QR في أي وقت.',
    },
  ],
  fr: [
    {
      title: 'Ajoutez vos colis facilement',
      body: 'Collez un numéro, un message complet AliExpress/Temu pour la détection automatique, ou scannez le code-barres.',
    },
    {
      title: 'Parcours clair et conseils simples',
      body: 'Suivez chaque étape de la Chine à l’Algérie avec des explications claires et une alerte après 10 jours sans mouvement.',
    },
    {
      title: 'Protection, modèles & rappels',
      body: 'Définissez la durée de protection acheteur, exportez un rappel .ics et copiez vos messages de litige ou poste.',
    },
    {
      title: 'Confidentialité & hors ligne',
      body: 'Vos colis restent stockés sur votre appareil. Sauvegardez en JSON ou partagez une carte/QR quand vous voulez.',
    },
  ],
  en: [
    {
      title: 'Add parcels your way',
      body: 'Paste a tracking code, drop in a full AliExpress/Temu message to auto-detect it, or scan a barcode with your camera.',
    },
    {
      title: 'Clear journey & plain advice',
      body: 'Follow every stage from China to Algeria with straightforward status explanations and 10-day stale alerts.',
    },
    {
      title: 'Protection, templates & reminders',
      body: 'Track buyer protection days left, download .ics calendar reminders, and copy dispute or post office messages.',
    },
    {
      title: 'Private & offline-ready',
      body: 'Your parcels stay on your device. Export JSON backups or share a card image and QR code anytime.',
    },
  ],
};

export const OnboardingTour: React.FC<OnboardingTourProps> = ({ lang, onClose }) => {
  const [step, setStep] = useState(0);
  useEscapeKey(onClose);
  const steps = STEPS[lang];
  const rtl = isRTL(lang);
  const isLast = step === steps.length - 1;

  const labels = {
    ar: { next: 'التالي', back: 'السابق', done: 'ابدأ الآن', skip: 'تخطي' },
    fr: { next: 'Suivant', back: 'Retour', done: 'Commencer', skip: 'Passer' },
    en: { next: 'Next', back: 'Back', done: 'Get started', skip: 'Skip' },
  }[lang];

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="glass-panel-strong w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl animate-sheet-in space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs font-bold text-[var(--accent)] tabular-nums">
            {step + 1} / {steps.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.skip}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 min-h-[104px]">
          <h3 className="text-xl font-extrabold text-slate-900 dark:text-white leading-snug">
            {steps[step].title}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {steps[step].body}
          </p>
        </div>

        <div className="flex gap-1.5" aria-hidden="true">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                i <= step ? 'bg-[var(--accent)]' : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pb-safe">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="min-h-[44px] px-4 rounded-2xl bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-bold flex items-center gap-1 cursor-pointer"
            >
              {rtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              {labels.back}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-2xl text-sm font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {labels.skip}
            </button>
          )}

          <button
            type="button"
            onClick={() => (isLast ? onClose() : setStep((s) => s + 1))}
            className="min-h-[44px] px-5 rounded-2xl bg-[var(--accent)] text-white text-sm font-bold flex items-center gap-1 cursor-pointer"
          >
            {isLast ? labels.done : labels.next}
            {!isLast && (rtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />)}
          </button>
        </div>
      </div>
    </div>
  );
};
