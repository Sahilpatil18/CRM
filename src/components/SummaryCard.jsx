import React from 'react';

const TONE_MAP = {
  blue: {
    iconBg: 'bg-brand-secondary text-brand-primary',
    badge: 'bg-brand-secondary text-brand-primary',
  },
  indigo: {
    iconBg: 'bg-[#EEF2FF] text-[#4F5BD5] dark:bg-[#6366F1]/20 dark:text-[#A5ABFB]',
    badge: 'bg-[#EEF2FF] text-[#4F5BD5] dark:bg-[#6366F1]/20 dark:text-[#A5ABFB]',
  },
  amber: {
    iconBg: 'bg-[#FFF5E6] text-[#B86E14] dark:bg-[#E09B3D]/20 dark:text-[#F4C47D]',
    badge: 'bg-[#FFF5E6] text-[#B86E14] dark:bg-[#E09B3D]/20 dark:text-[#F4C47D]',
  },
  teal: {
    iconBg: 'bg-brand-accentSoft text-[#218776] dark:text-[#6EE0CC]',
    badge: 'bg-brand-accentSoft text-[#218776] dark:text-[#6EE0CC]',
  },
};

export default function SummaryCard({
  title,
  value,
  subtitle,
  badgeText,
  icon: Icon,
  tone = 'blue',
  loading = false,
  onClick,
}) {
  const styles = TONE_MAP[tone] || TONE_MAP.blue;

  if (loading) {
    return (
      <div className="rounded-2xl border border-line bg-surface-card p-5 shadow-card animate-pulse">
        <div className="flex items-start justify-between">
          <div className="space-y-2.5 flex-1">
            <div className="h-3.5 w-24 rounded-md bg-surface-muted" />
            <div className="h-8 w-16 rounded-lg bg-surface-muted" />
            <div className="h-3 w-32 rounded-md bg-surface-muted" />
          </div>
          <div className="w-11 h-11 rounded-xl bg-surface-muted" />
        </div>
      </div>
    );
  }

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full text-left rounded-2xl border border-line bg-surface-card p-5 shadow-card hover:shadow-cardHover hover:-translate-y-0.5 transition-all duration-200 ${
        onClick ? 'cursor-pointer focus-visible:ring-2 focus-visible:ring-[#4F83CC]/40' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            {title}
          </p>
          <div className="mt-2 flex items-baseline gap-2.5 flex-wrap">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-ink-primary">
              {value}
            </span>
            {badgeText && (
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${styles.badge}`}>
                {badgeText}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="mt-1.5 text-xs text-ink-secondary truncate">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${styles.iconBg}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </Wrapper>
  );
}
