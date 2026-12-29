import React from 'react';
import { BarChart3, BookOpen, Package, Settings, Tag } from 'lucide-react';
import { APP_CONFIG } from '../../config/app.config';
import { Language, TranslationDict } from '../../i18n';
import { ActiveRoute } from './Header';

interface BottomNavProps {
  t: TranslationDict;
  lang: Language;
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ t, lang, activeRoute, onNavigate }) => {
  const extra = {
    ar: { stats: 'الإحصائيات', deals: 'عروض' },
    fr: { stats: 'Stats', deals: 'Plans' },
    en: { stats: 'Stats', deals: 'Deals' },
  }[lang];

  const tabs: { id: ActiveRoute; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'parcels', label: t.nav.parcels, Icon: Package },
    ...(APP_CONFIG.features.statsAndBadges ? [{ id: 'stats' as const, label: extra.stats, Icon: BarChart3 }] : []),
    ...(APP_CONFIG.features.dealsSection ? [{ id: 'deals' as const, label: extra.deals, Icon: Tag }] : []),
    ...(APP_CONFIG.features.statusGuide ? [{ id: 'guide' as const, label: t.nav.guide, Icon: BookOpen }] : []),
    { id: 'settings', label: t.nav.settings, Icon: Settings },
  ];

  return (
    <nav
      aria-label="Primary"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 glass-panel-strong border-t border-slate-200/70 dark:border-slate-800/80 pb-safe"
    >
      <div className="flex h-14 items-center justify-around">
        {tabs.map(({ id, label, Icon }) => {
          const active = activeRoute === id || (id === 'parcels' && activeRoute === 'archive');
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active ? 'text-[var(--accent)]' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'scale-105' : ''} transition-transform`} />
              <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
