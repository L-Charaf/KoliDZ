import React from 'react';
import { StageIllustration } from '../../components/illustrations/RouteIcons';
import { TranslationDict } from '../../i18n';
import { JourneyStage } from '../../types/parcel';

export const JOURNEY_STAGES: JourneyStage[] = ['china', 'transit', 'algeria', 'delivered'];

export function getStageIndex(stage: JourneyStage): number {
  return JOURNEY_STAGES.indexOf(stage);
}

interface JourneyTimelineProps {
  stage: JourneyStage;
  t: TranslationDict;
  compact?: boolean;
}

export const JourneyTimeline: React.FC<JourneyTimelineProps> = ({ stage, t, compact = false }) => {
  const activeIdx = getStageIndex(stage);
  const progressPct = (activeIdx / (JOURNEY_STAGES.length - 1)) * 100;

  if (compact) {
    return (
      <div className="space-y-1.5" aria-label={t.detail.timelineTitle}>
        <div className="relative h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800/90 overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-transform duration-500 ease-out origin-start"
            style={{
              width: `${Math.max(12, progressPct)}%`,
            }}
          />
        </div>
        <div className="grid grid-cols-4 text-[11px] font-medium">
          {JOURNEY_STAGES.map((st, idx) => {
            const done = idx <= activeIdx;
            const current = idx === activeIdx;
            return (
              <span
                key={st}
                className={`truncate ${
                  idx === 0
                    ? 'text-start'
                    : idx === 3
                    ? 'text-end'
                    : 'text-center'
                } ${
                  current
                    ? 'text-[var(--accent)] font-bold'
                    : done
                    ? 'text-slate-700 dark:text-slate-300'
                    : 'text-slate-400 dark:text-slate-600'
                }`}
              >
                {t.stages[st]}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800/80 p-4 sm:p-5">
      <div className="relative flex items-start justify-between">
        {/* Background connector rail */}
        <div
          className="absolute top-6 inset-x-7 h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
          aria-hidden="true"
        >
          <div
            className="h-full rounded-full bg-gradient-to-l rtl:bg-gradient-to-r from-[var(--accent)] to-sky-400 transition-all duration-700 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {JOURNEY_STAGES.map((st, idx) => {
          const isCompleted = idx < activeIdx;
          const isCurrent = idx === activeIdx;
          const animClass =
            isCurrent && st === 'transit'
              ? 'animate-plane-glide'
              : isCurrent && st === 'algeria'
              ? 'animate-float-gentle'
              : '';

          return (
            <div key={st} className="relative z-10 flex flex-col items-center gap-2 flex-1 min-w-0">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 ${
                  isCurrent
                    ? 'bg-[var(--accent)] text-white shadow-lg scale-105'
                    : isCompleted
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'bg-white dark:bg-slate-900 text-slate-400 dark:text-slate-600 border border-slate-200 dark:border-slate-800'
                } ${animClass}`}
              >
                <StageIllustration stage={st} className="w-6 h-6" />
              </div>
              <span
                className={`text-xs font-semibold text-center leading-tight whitespace-nowrap ${
                  isCurrent
                    ? 'text-[var(--accent)] font-bold'
                    : isCompleted
                    ? 'text-slate-800 dark:text-slate-200'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {t.stages[st]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
