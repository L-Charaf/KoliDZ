import React from 'react';
import { TranslationDict } from '../../i18n';
import { ParcelStatusKey } from '../../types/parcel';

const ORDERED_STATUSES: ParcelStatusKey[] = [
  'order_placed',
  'warehouse_processing',
  'departed_origin',
  'in_transit',
  'arrived_algeria',
  'customs_clearance',
  'post_office_ready',
  'out_for_delivery',
  'delivered',
  'exception',
];

export const StatusGuideView: React.FC<{ t: TranslationDict }> = ({ t }) => (
  <section className="max-w-4xl mx-auto space-y-6 animate-card-in">
    <div>
      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
        {t.guide.title}
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t.guide.subtitle}</p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {ORDERED_STATUSES.map((key, idx) => {
        const info = t.statuses[key];
        const isAlert = key === 'exception';
        const isDone = key === 'delivered';
        return (
          <article key={key} className="glass-panel rounded-3xl p-5 space-y-3 flex flex-col">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                {String(idx + 1).padStart(2, '0')}.
              </span>
              <h2
                className={`text-base font-bold ${
                  isDone
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : isAlert
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {info.label}
              </h2>
            </div>

            <div className="space-y-2 text-sm flex-1">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{info.explanation}</p>
              <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800/80">
                <span className="text-xs font-bold text-[var(--accent)]">{t.guide.whatToDo}</span>
                <p className="text-slate-800 dark:text-slate-200 mt-0.5 leading-relaxed">{info.advice}</p>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  </section>
);
