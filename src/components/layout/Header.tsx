import React from 'react';
import { Plus, Settings } from 'lucide-react';
import { APP_CONFIG } from '../../config/app.config';
import { Language, TranslationDict } from '../../i18n';

export type ActiveRoute = 'parcels' | 'archive' | 'stats' | 'deals' | 'guide' | 'settings';

interface HeaderProps {
  t: TranslationDict;
  lang: Language;
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  onOpenAdd: () => void;
}

export const Header: React.FC<HeaderProps> = ({ t, lang, activeRoute, onNavigate, onOpenAdd }) => {
  const extraLabels = {
    ar: { stats: 'الإحصائيات', deals: 'عروض' },
    fr: { stats: 'Stats', deals: 'Bons plans' },
    en: { stats: 'Stats', deals: 'Deals' },
  }[lang];

  // Clean Top Bar Contract on desktop, honoring APP_CONFIG.features flags
  const navItems: { id: ActiveRoute; label: string }[] = [
    { id: 'parcels', label: t.nav.parcels },
    ...(APP_CONFIG.features.statsAndBadges ? [{ id: 'stats' as const, label: extraLabels.stats }] : []),
    ...(APP_CONFIG.features.dealsSection ? [{ id: 'deals' as const, label: extraLabels.deals }] : []),
    ...(APP_CONFIG.features.statusGuide ? [{ id: 'guide' as const, label: t.nav.guide }] : []),
    { id: 'settings', label: t.nav.settings },
  ];

  return (
    <header className="sticky top-0 z-30 glass-panel border-b border-slate-200/70 dark:border-slate-800/80 pt-safe">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 h-12 md:h-16 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('parcels')}
          className="text-xl md:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center"
        >
          {t.brand}
        </button>

        {/* Zone 2: Clean Typography Nav Links (Desktop) */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-semibold">
          {navItems.map((item) => {
            const active =
              activeRoute === item.id || (item.id === 'parcels' && activeRoute === 'archive');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-[var(--accent)]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 rounded-full bg-[var(--accent)]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label={t.nav.settings}
            className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition cursor-pointer"
          >
            <Settings className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onOpenAdd}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 md:px-4 h-9 md:h-10 rounded-xl bg-[var(--accent)] text-white text-xs md:text-sm font-bold shadow-sm hover:opacity-92 active:scale-95 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.nav.addParcel}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
