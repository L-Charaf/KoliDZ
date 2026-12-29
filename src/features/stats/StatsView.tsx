import React from 'react';
import { Award, Lock } from 'lucide-react';
import { formatDaysCount, Language } from '../../i18n';
import { computeAchievementBadges, computePersonalStats } from '../../services/badges';
import { Parcel } from '../../types/parcel';

interface StatsViewProps {
  parcels: Parcel[];
  lang: Language;
  staleAlertDays: number;
}

export const StatsView: React.FC<StatsViewProps> = ({ parcels, lang, staleAlertDays }) => {
  const stats = computePersonalStats(parcels, staleAlertDays);
  const badges = computeAchievementBadges(parcels);
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  const labels = {
    ar: {
      title: 'إحصائياتي والإنجازات',
      subtitle: 'محسوبة مباشرة من طرودك المحفوظة على جهازك فقط.',
      total: 'إجمالي الطرود',
      delivered: 'تم التسليم',
      active: 'قيد الشحن',
      avgDays: 'متوسط التوصيل',
      noAvg: '—',
      stores: 'توزيع المتاجر',
      badgesTitle: 'شارات الإنجاز',
      unlocked: 'مفتوحة',
    },
    fr: {
      title: 'Statistiques & badges',
      subtitle: 'Calculés localement à partir de vos colis enregistrés.',
      total: 'Total colis',
      delivered: 'Livrés',
      active: 'En cours',
      avgDays: 'Délai moyen',
      noAvg: '—',
      stores: 'Répartition boutiques',
      badgesTitle: 'Badges débloqués',
      unlocked: 'débloqués',
    },
    en: {
      title: 'Stats & badges',
      subtitle: 'Calculated strictly from parcels saved on your device.',
      total: 'Total parcels',
      delivered: 'Delivered',
      active: 'In transit',
      avgDays: 'Avg delivery',
      noAvg: '—',
      stores: 'Store split',
      badgesTitle: 'Achievement badges',
      unlocked: 'unlocked',
    },
  }[lang];

  const aePct = stats.total > 0 ? Math.round((stats.aliexpressCount / stats.total) * 100) : 0;
  const temuPct = stats.total > 0 ? Math.round((stats.temuCount / stats.total) * 100) : 0;

  return (
    <section className="max-w-4xl mx-auto space-y-6 animate-card-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          {labels.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{labels.subtitle}</p>
      </div>

      {/* Real metrics strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-2xl sm:text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {stats.total}
          </div>
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">{labels.total}</div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-2xl sm:text-3xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.delivered}
          </div>
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">{labels.delivered}</div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--accent)]">
            {stats.active}
          </div>
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">{labels.active}</div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xl sm:text-2xl font-extrabold tabular-nums text-sky-600 dark:text-sky-400">
            {stats.avgDeliveryDays !== null
              ? formatDaysCount(stats.avgDeliveryDays, lang, 'nominative')
              : labels.noAvg}
          </div>
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">{labels.avgDays}</div>
        </div>
      </div>

      {/* Store distribution */}
      {stats.total > 0 && (
        <div className="glass-panel rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
            <span>{labels.stores}</span>
            <span className="tabular-nums text-slate-500">
              AliExpress {stats.aliexpressCount} · Temu {stats.temuCount}
            </span>
          </div>
          <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
            <div className="h-full bg-[var(--accent)]" style={{ width: `${aePct}%` }} />
            <div className="h-full bg-amber-500" style={{ width: `${temuPct}%` }} />
          </div>
        </div>
      )}

      {/* Achievement Badges */}
      <div className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">{labels.badgesTitle}</h2>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {unlockedCount}/{badges.length} {labels.unlocked}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {badges.map((badge) => (
            <article
              key={badge.id}
              className={`glass-panel rounded-3xl p-5 space-y-2.5 transition ${
                badge.unlocked ? 'border-[var(--accent)]/40' : 'opacity-70'
              }`}
            >
              <div className="flex items-center justify-between">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                    badge.unlocked
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'bg-slate-200/70 dark:bg-slate-800 text-slate-400'
                  }`}
                >
                  {badge.unlocked ? <Award className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                </div>
                <span className="text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400">
                  {Math.round(badge.progress * 100)}%
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{badge.title[lang]}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{badge.desc[lang]}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
