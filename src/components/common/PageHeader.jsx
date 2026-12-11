import React from 'react';
import { IconArrowLeft } from './Icons';

export default function PageHeader({
  title,
  subtitle = '',
  backLabel = '',
  onBack = null,
  badge = null,
  actions = null,
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="min-w-0">
        {backLabel && onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-brand-primary mb-2"
          >
            <IconArrowLeft className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink-primary">
            {title}
          </h1>
          {badge}
        </div>
        {subtitle && (
          <p className="text-sm text-ink-secondary mt-0.5">{subtitle}</p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
