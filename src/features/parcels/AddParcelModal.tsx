import React, { useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { APP_CONFIG } from '../../config/app.config';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { NewParcelInput } from '../../hooks/useParcels';
import { TranslationDict } from '../../i18n';
import { normalizeTrackingCode } from '../../services/trackingParser';
import { StoreType } from '../../types/parcel';
import { BarcodeScanner } from './BarcodeScanner';

interface AddParcelModalProps {
  t: TranslationDict;
  lang: 'ar' | 'fr' | 'en';
  reducedMotion: boolean;
  onAdd: (input: NewParcelInput) => { ok: true } | { ok: false; reason: 'duplicate' };
  onClose: () => void;
}

export const AddParcelModal: React.FC<AddParcelModalProps> = ({
  t,
  reducedMotion,
  onAdd,
  onClose,
}) => {
  const [trackingNumber, setTrackingNumber] = useState('');
  const [name, setName] = useState('');
  const [store, setStore] = useState<StoreType>('aliexpress');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const submittingRef = useRef(false);

  useEscapeKey(onClose, !showScanner);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    const cleaned = normalizeTrackingCode(trackingNumber);
    if (!cleaned || !name.trim()) {
      setError(t.addModal.errorRequired);
      return;
    }

    submittingRef.current = true;
    const todayIso = new Date().toISOString().slice(0, 10);
    const res = onAdd({
      trackingNumber: cleaned,
      name: name.trim(),
      store,
      orderDate: todayIso,
      protectionDays: 60,
      tags: [],
      notes,
    });

    if (!res.ok) {
      submittingRef.current = false;
      setError(t.addModal.errorDuplicate);
      return;
    }
    onClose();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm sm:p-4"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.addModal.title}
          className="glass-panel-strong w-full sm:max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-3xl flex flex-col shadow-2xl animate-sheet-in overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Mobile drag handle */}
          <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-3 shrink-0" />

          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-4 pb-3 border-b border-slate-200/70 dark:border-slate-800/80 shrink-0">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">{t.addModal.title}</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.addModal.cancel}
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable form body */}
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
            {/* Tracking number + Barcode scan trigger */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {t.addModal.trackingLabel} *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={32}
                  value={trackingNumber}
                  onChange={(e) => {
                    setTrackingNumber(e.target.value);
                    setError(null);
                  }}
                  placeholder={t.addModal.trackingPlaceholder}
                  dir="ltr"
                  className="flex-1 h-11 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 px-3.5 font-mono text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[var(--accent)] focus:outline-none"
                />
                {APP_CONFIG.features.barcodeScanner && (
                  <button
                    type="button"
                    onClick={() => setShowScanner(true)}
                    className="h-11 px-3.5 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-bold flex items-center gap-1.5 hover:opacity-90 active:scale-95 transition whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{t.addModal.scanBarcode}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Parcel name */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {t.addModal.nameLabel} *
              </label>
              <input
                type="text"
                dir="auto"
                maxLength={120}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                placeholder={t.addModal.namePlaceholder}
                className="w-full h-11 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 px-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {/* Store selector (full width) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {t.addModal.storeLabel}
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800">
                {(['aliexpress', 'temu', 'other'] as StoreType[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStore(s)}
                    className={`h-10 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      store === s
                        ? 'bg-white dark:bg-slate-800 text-[var(--accent)] shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {s === 'aliexpress' ? 'AliExpress' : s === 'temu' ? 'Temu' : t.filters.other}
                  </button>
                ))}
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {t.addModal.notesLabel}
              </label>
              <textarea
                rows={2}
                dir="auto"
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.addModal.notesPlaceholder}
                className="w-full rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[var(--accent)] focus:outline-none resize-none"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}

            {/* Footer actions */}
            <div className="flex gap-2.5 pt-2 pb-safe">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[46px] rounded-2xl bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-bold hover:opacity-90 transition cursor-pointer"
              >
                {t.addModal.cancel}
              </button>
              <button
                type="submit"
                className="flex-[1.6] min-h-[46px] rounded-2xl bg-[var(--accent)] text-white text-sm font-bold shadow-sm hover:opacity-92 active:scale-[0.98] transition cursor-pointer"
              >
                {t.addModal.submit}
              </button>
            </div>
          </form>
        </div>
      </div>

      {showScanner && (
        <BarcodeScanner
          t={t}
          reducedMotion={reducedMotion}
          onDetected={(code) => {
            setTrackingNumber(code);
            setShowScanner(false);
            setError(null);
          }}
          onClose={() => setShowScanner(false)}
        />
      )}
    </>
  );
};
