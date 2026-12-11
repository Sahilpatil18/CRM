import React from 'react';
import { useToast } from '../../context/ToastContext';
import { IconAlertCircle, IconCheckCircle, IconClose } from './Icons';

export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto animate-toast-in flex items-start gap-3 p-3.5 rounded-2xl border shadow-modal bg-surface-card ${
              isError
                ? 'border-[#F2B8BA] dark:border-[#D96B6E]/40'
                : 'border-[#BCE7DF] dark:border-[#48B8A5]/40'
            }`}
          >
            <div
              className={`mt-0.5 shrink-0 rounded-xl p-1.5 ${
                isError
                  ? 'bg-[#FDF0F0] text-[#B83B3E] dark:bg-[#D96B6E]/20 dark:text-[#F2A4A6]'
                  : 'bg-brand-accentSoft text-[#1E7C6C] dark:text-[#7CE0CF]'
              }`}
            >
              {isError ? <IconAlertCircle className="w-4 h-4" /> : <IconCheckCircle className="w-4 h-4" />}
            </div>
            <div className="flex-1 min-w-0">
              {toast.title && (
                <p className="text-sm font-semibold text-ink-primary">{toast.title}</p>
              )}
              {toast.message && (
                <p className="text-xs text-ink-secondary mt-0.5 leading-relaxed">{toast.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-surface-muted"
            >
              <IconClose className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
