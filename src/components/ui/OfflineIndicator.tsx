import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { TranslationDict } from '../../i18n';

export const OfflineIndicator: React.FC<{ t: TranslationDict }> = ({ t }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="mx-auto max-w-6xl px-4 pt-3"
    >
      <div className="flex items-center gap-2.5 rounded-2xl bg-amber-500/12 dark:bg-amber-400/15 border border-amber-500/25 px-4 py-2.5 text-xs sm:text-sm font-medium text-amber-800 dark:text-amber-200">
        <WifiOff className="w-4 h-4 shrink-0" />
        <span>{t.offline.banner}</span>
      </div>
    </div>
  );
};
