import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { TranslationDict } from '../../i18n';

interface PWAInstallButtonProps {
  t: TranslationDict;
  variant?: 'inline' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ t, variant = 'inline' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (!isInstallable && !isIOS && variant === 'inline') {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'card' ? (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[var(--accent-soft)] text-[var(--accent)] shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{t.settings.installApp}</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                {t.settings.installDesc}
              </p>
            </div>
          </div>
          {isInstallable ? (
            <button
              type="button"
              onClick={handleClick}
              className="w-full min-h-[44px] rounded-xl bg-[var(--accent)] text-white text-sm font-bold flex items-center justify-center gap-2 hover:opacity-92 active:scale-[0.98] transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {t.settings.installBtn}
            </button>
          ) : (
            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 bg-white/70 dark:bg-slate-950/50 rounded-xl p-3 border border-slate-200/60 dark:border-slate-800/80">
              <p className="font-semibold text-slate-800 dark:text-slate-200">{t.settings.installIosHint}</p>
              <p>{t.settings.iosStep1}</p>
              <p>{t.settings.iosStep2}</p>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-90 active:scale-95 transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          {t.settings.installBtn}
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="glass-panel-strong rounded-3xl p-6 max-w-sm w-full shadow-2xl animate-sheet-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{t.settings.installApp}</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">{t.settings.installIosHint}</p>
            <div className="text-sm text-slate-600 dark:text-slate-300 space-y-1.5">
              <p>{t.settings.iosStep1}</p>
              <p>{t.settings.iosStep2}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-sm font-bold cursor-pointer"
            >
              {t.settings.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
