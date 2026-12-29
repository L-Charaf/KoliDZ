import React, { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { DEALS_CONFIG, isSafeExternalUrl } from '../../config/deals.config';
import { Language } from '../../i18n';

export const DealsView: React.FC<{ lang: Language }> = ({ lang }) => {
  const [storeFilter, setStoreFilter] = useState<'all' | 'aliexpress' | 'temu'>('all');

  const labels = {
    ar: {
      title: 'روابط وعروض',
      subtitle: 'روابط رسمية مختارة للتسوق من AliExpress و Temu نحو الجزائر.',
      open: 'زيارة المتجر',
      all: 'الكل',
      empty: 'لا توجد روابط متاحة حالياً.',
    },
    fr: {
      title: 'Bons plans',
      subtitle: 'Liens officiels sélectionnés pour commander sur AliExpress et Temu depuis l’Algérie.',
      open: 'Ouvrir la boutique',
      all: 'Tous',
      empty: 'Aucun lien disponible pour le moment.',
    },
    en: {
      title: 'Deals & links',
      subtitle: 'Curated official links for shopping on AliExpress and Temu from Algeria.',
      open: 'Visit store',
      all: 'All',
      empty: 'No links available right now.',
    },
  }[lang];

  const safeDeals = DEALS_CONFIG.filter(
    (d) => isSafeExternalUrl(d.affiliateUrl) && (storeFilter === 'all' || d.store === storeFilter)
  );

  const filterOptions: { id: 'all' | 'aliexpress' | 'temu'; label: string }[] = [
    { id: 'all', label: labels.all },
    { id: 'aliexpress', label: 'AliExpress' },
    { id: 'temu', label: 'Temu' },
  ];

  return (
    <section className="max-w-4xl mx-auto space-y-6 animate-card-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {labels.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{labels.subtitle}</p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 self-start">
          {filterOptions.map((opt) => {
            const active = storeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStoreFilter(opt.id)}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--accent)] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {safeDeals.length === 0 ? (
        <div className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {labels.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {safeDeals.map((deal) => (
            <article key={deal.id} className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                  {deal.store === 'aliexpress' ? 'AliExpress' : 'Temu'} · {deal.category[lang]}
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                  {deal.title[lang]}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {deal.description[lang]}
                </p>
              </div>

              <a
                href={deal.affiliateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs sm:text-sm font-bold hover:opacity-90 transition self-start"
              >
                <span>{labels.open}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
