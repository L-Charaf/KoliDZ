import React from 'react';
import { RotateCcw, X } from 'lucide-react';

interface ToastProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, actionLabel, onAction, onDismiss }) => (
  <div
    role="status"
    aria-live="polite"
    className="fixed bottom-20 md:bottom-6 inset-x-4 md:inset-x-auto md:end-6 z-50 flex justify-center md:justify-end pointer-events-none animate-sheet-in"
  >
    <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 px-4 py-3 shadow-2xl border border-white/10 dark:border-slate-900/10 max-w-md w-full md:w-auto">
      <span className="text-sm font-medium flex-1">{message}</span>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold bg-[var(--accent)] text-white hover:opacity-90 active:scale-95 transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {actionLabel}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Close"
        className="p-1 rounded-lg opacity-70 hover:opacity-100 transition cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  </div>
);
