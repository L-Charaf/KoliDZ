import React from 'react';
import {
  Archive,
  Check,
  Compass,
  Download,
  Globe,
  Monitor,
  Moon,
  Sun,
  Upload,
  Zap,
} from 'lucide-react';
import { APP_CONFIG } from '../../config/app.config';
import { ACCENT_PRESETS } from '../../config/theme.config';
import { PWAInstallButton } from '../../components/ui/PWAInstallButton';
import { TranslationDict } from '../../i18n';
import { exportBackupJson, parseBackupFile } from '../../services/backup';
import { AccentId, AppSettings, Language, Parcel, ThemeMode } from '../../types/parcel';
import { AdminQuotaPanel } from './AdminQuotaPanel';

interface SettingsViewProps {
  t: TranslationDict;
  settings: AppSettings;
  parcels: Parcel[];
  onUpdate: (patch: Partial<AppSettings>) => void;
  onImportParcels: (items: Parcel[]) => number;
  onOpenArchive: () => void;
  onStartTour: () => void;
  onToast: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  t,
  settings,
  parcels,
  onUpdate,
  onImportParcels,
  onOpenArchive,
  onStartTour,
  onToast,
}) => {
  const themeOptions: { id: ThemeMode; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dark', label: t.settings.dark, Icon: Moon },
    { id: 'light', label: t.settings.light, Icon: Sun },
    { id: 'auto', label: t.settings.auto, Icon: Monitor },
  ];

  const langOptions: { id: Language; label: string }[] = [
    { id: 'ar', label: 'العربية' },
    { id: 'fr', label: 'Français' },
    { id: 'en', label: 'English' },
  ];

  const extra = {
    ar: {
      backupTitle: 'النسخ الاحتياطي ونقل البيانات',
      backupDesc: 'احفظ نسخة JSON من طرودك على جهازك أو استورد نسخة سابقة.',
      exportBtn: 'تصدير نسخة احتياطية',
      importBtn: 'استيراد نسخة احتياطية',
      exported: 'تم تنزيل ملف النسخة الاحتياطية',
      imported: (n: number) => `تم استيراد ${n} طرد جديد`,
      invalidFile: 'ملف النسخة الاحتياطية غير صالح',
      tourBtn: 'تشغيل الجولة التعريفية',
      archiveBtn: 'فتح الأرشيف',
    },
    fr: {
      backupTitle: 'Sauvegarde & transfert',
      backupDesc: 'Exportez vos colis en JSON ou restaurez une sauvegarde locale.',
      exportBtn: 'Exporter (JSON)',
      importBtn: 'Importer (JSON)',
      exported: 'Sauvegarde téléchargée',
      imported: (n: number) => `${n} colis importé(s)`,
      invalidFile: 'Fichier de sauvegarde invalide',
      tourBtn: 'Lancer le guide rapide',
      archiveBtn: 'Ouvrir les archives',
    },
    en: {
      backupTitle: 'Backup & restore',
      backupDesc: 'Export your saved parcels to a JSON file or restore a previous backup.',
      exportBtn: 'Export JSON',
      importBtn: 'Import JSON',
      exported: 'Backup file downloaded',
      imported: (n: number) => `Imported ${n} new parcel(s)`,
      invalidFile: 'Invalid backup file',
      tourBtn: 'Replay quick tour',
      archiveBtn: 'Open archive',
    },
  }[settings.language];

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onToast(extra.invalidFile);
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseBackupFile(text);
      if (!parsed.ok) {
        onToast(extra.invalidFile);
        return;
      }
      const added = onImportParcels(parsed.parcels);
      onToast(extra.imported(added));
    } catch {
      onToast(extra.invalidFile);
    }
  };

  return (
    <section className="max-w-3xl mx-auto space-y-6 animate-card-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          {t.settings.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t.footer.note}</p>
      </div>

      {/* Appearance */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-6">
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t.settings.theme}</h2>
          <div className="grid grid-cols-3 gap-2">
            {themeOptions.map(({ id, label, Icon }) => {
              const active = settings.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdate({ theme: id })}
                  className={`min-h-[48px] rounded-2xl flex items-center justify-center gap-2 text-sm font-semibold border transition cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-sm'
                      : 'bg-slate-50/70 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:border-[var(--accent)]/40'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Accent Color Picker */}
        <div className="space-y-3 pt-4 border-t border-slate-200/70 dark:border-slate-800/80">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t.settings.accentColor}</h2>
          <div className="flex flex-wrap gap-3">
            {ACCENT_PRESETS.map((preset) => {
              const active = settings.accent === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdate({ accent: preset.id as AccentId })}
                  aria-label={preset.label[settings.language]}
                  className={`group flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-2xl border transition cursor-pointer ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-slate-900 dark:text-white font-bold'
                      : 'border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: preset.hex }}
                  >
                    {active && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <span className="text-xs sm:text-sm whitespace-nowrap">{preset.label[settings.language]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Language */}
        <div className="space-y-3 pt-4 border-t border-slate-200/70 dark:border-slate-800/80">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t.settings.language}</h2>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {langOptions.map((opt) => {
              const active = settings.language === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdate({ language: opt.id })}
                  className={`min-h-[46px] rounded-2xl text-sm font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-transparent'
                      : 'bg-slate-50/70 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:border-[var(--accent)]/40'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Reduced Motion */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t.settings.reducedMotion}</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                {t.settings.reducedMotionDesc}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.reducedMotion}
            onClick={() => onUpdate({ reducedMotion: !settings.reducedMotion })}
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
              settings.reducedMotion ? 'bg-[var(--accent)]' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-1 start-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                settings.reducedMotion ? 'ltr:translate-x-5 rtl:-translate-x-5' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Backup Export / Import */}
      {APP_CONFIG.features.backupExportImport && (
        <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{extra.backupTitle}</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{extra.backupDesc}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                exportBackupJson(parcels, settings);
                onToast(extra.exported);
              }}
              className="min-h-[44px] rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] text-sm font-bold flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {extra.exportBtn}
            </button>
            <label className="min-h-[44px] rounded-2xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-sm font-bold flex items-center justify-center gap-2 hover:border-[var(--accent)]/50 cursor-pointer">
              <Upload className="w-4 h-4" />
              {extra.importBtn}
              <input type="file" accept="application/json,.json" className="hidden" onChange={handleImportFile} />
            </label>
          </div>
        </div>
      )}

      {/* Quick Actions: Archive & Onboarding Tour */}
      <div className={`grid grid-cols-1 ${APP_CONFIG.features.onboardingTour ? 'sm:grid-cols-2' : ''} gap-3`}>
        <button
          type="button"
          onClick={onOpenArchive}
          className="glass-panel rounded-2xl p-4 flex items-center justify-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-200 hover:border-[var(--accent)]/50 cursor-pointer"
        >
          <Archive className="w-4 h-4 text-[var(--accent)]" />
          {extra.archiveBtn}
        </button>
        {APP_CONFIG.features.onboardingTour && (
          <button
            type="button"
            onClick={onStartTour}
            className="glass-panel rounded-2xl p-4 flex items-center justify-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-200 hover:border-[var(--accent)]/50 cursor-pointer"
          >
            <Compass className="w-4 h-4 text-[var(--accent)]" />
            {extra.tourBtn}
          </button>
        )}
      </div>

      {/* Password-protected Admin Quota Panel */}
      {APP_CONFIG.features.adminQuotaView && <AdminQuotaPanel lang={settings.language} />}

      {/* PWA Install card */}
      <PWAInstallButton t={t} variant="card" />

      <p className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400 pt-2">
        {APP_CONFIG.credit}
      </p>
    </section>
  );
};
