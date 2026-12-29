import React from 'react';
import { APP_CONFIG } from '../../config/app.config';
import { TranslationDict } from '../../i18n';

export const Footer: React.FC<{ t: TranslationDict }> = ({ t }) => (
  <footer className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-24 md:pb-10 text-center sm:text-start">
    <div className="border-t border-slate-200/80 dark:border-slate-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
      <p>{t.footer.note}</p>
      <p className="font-semibold text-slate-700 dark:text-slate-300">{APP_CONFIG.credit}</p>
    </div>
  </footer>
);
