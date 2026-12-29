import React from 'react';

export const SkeletonCard: React.FC = () => (
  <div className="glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
    <div className="flex items-start gap-3.5">
      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 skeleton-shimmer shrink-0" />
      <div className="flex-1 space-y-2.5 pt-1">
        <div className="h-4 w-3/4 rounded-lg bg-slate-200/80 dark:bg-slate-800/80 skeleton-shimmer" />
        <div className="h-3 w-1/2 rounded-lg bg-slate-200/60 dark:bg-slate-800/60 skeleton-shimmer" />
        <div className="h-3 w-2/5 rounded-lg bg-slate-200/50 dark:bg-slate-800/50 skeleton-shimmer" />
      </div>
    </div>
    <div className="h-2.5 w-full rounded-full bg-slate-200/70 dark:bg-slate-800/70 skeleton-shimmer" />
    <div className="flex items-center justify-between pt-1">
      <div className="h-3 w-24 rounded-lg bg-slate-200/60 dark:bg-slate-800/60 skeleton-shimmer" />
      <div className="h-3 w-16 rounded-lg bg-slate-200/60 dark:bg-slate-800/60 skeleton-shimmer" />
    </div>
  </div>
);
