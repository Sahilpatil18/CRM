import React from 'react';

const TONE_MAP = {
  blue: {
    iconBg: 'bg-brand-secondary text-brand-primary',
    compactIconBg: 'bg-[#6250F5] text-white',
    sparklineColor: 'text-[#6250F5]',
    sparklinePath: 'M3 32 L14 25 L24 28 L35 15 L45 19 L59 5',
    badge: 'bg-brand-secondary text-brand-primary',
    cardBg: 'bg-[#eef2ff] border-[#c7d2fe] dark:bg-[#302F48] dark:border-[#444263]',
  },
  indigo: {
    iconBg: 'bg-[#EEF2FF] text-[#4F5BD5] dark:bg-[#6366F1]/20 dark:text-[#A5ABFB]',
    compactIconBg: 'bg-[#3976F6] text-white',
    sparklineColor: 'text-[#3976F6]',
    sparklinePath: 'M3 33 L14 28 L24 29 L36 18 L46 21 L59 7',
    badge: 'bg-[#EEF2FF] text-[#4F5BD5] dark:bg-[#6366F1]/20 dark:text-[#A5ABFB]',
    cardBg: 'bg-[#eff6ff] border-[#bfdbfe] dark:bg-[#28364D] dark:border-[#3B4D69]',
  },
  violet: {
    iconBg: 'bg-[#F5EEFC] text-[#7C3AED] dark:bg-[#9D6CE0]/20 dark:text-[#CBB0F2]',
    compactIconBg: 'bg-[#8B46E8] text-white',
    sparklineColor: 'text-[#8B46E8]',
    sparklinePath: 'M3 30 L15 27 L24 30 L35 17 L47 20 L59 5',
    badge: 'bg-[#F5EEFC] text-[#7C3AED] dark:bg-[#9D6CE0]/20 dark:text-[#CBB0F2]',
    cardBg: 'bg-[#f3e8ff] border-[#e9d5ff] dark:bg-[#382F4D] dark:border-[#4E416B]',
  },
  amber: {
    iconBg: 'bg-[#FFF5E6] text-[#B86E14] dark:bg-[#E09B3D]/20 dark:text-[#F4C47D]',
    compactIconBg: 'bg-[#E89827] text-white',
    sparklineColor: 'text-[#E89827]',
    sparklinePath: 'M3 33 L14 28 L24 29 L36 18 L46 19 L59 7',
    badge: 'bg-[#FFF5E6] text-[#B86E14] dark:bg-[#E09B3D]/20 dark:text-[#F4C47D]',
    cardBg: 'bg-[#fff7ed] border-[#fed7aa] dark:bg-[#47382B] dark:border-[#634C37]',
  },
  teal: {
    iconBg: 'bg-brand-accentSoft text-[#218776] dark:text-[#6EE0CC]',
    compactIconBg: 'bg-[#25A88D] text-white',
    sparklineColor: 'text-[#25A88D]',
    sparklinePath: 'M3 32 L14 25 L24 28 L36 16 L46 19 L59 5',
    badge: 'bg-brand-accentSoft text-[#218776] dark:text-[#6EE0CC]',
    cardBg: 'bg-[#DFF4EC] border-[#CDEBDF] dark:bg-[#263F3B] dark:border-[#375C54]',
  },
  emerald: {
    iconBg: 'bg-[#E7F8EF] text-[#1B7448] dark:bg-[#38B27B]/20 dark:text-[#7FE0B3]',
    compactIconBg: 'bg-[#1EAE75] text-white',
    sparklineColor: 'text-[#1EAE75]',
    sparklinePath: 'M3 33 L14 28 L24 29 L36 16 L46 21 L59 7',
    badge: 'bg-[#E7F8EF] text-[#1B7448] dark:bg-[#38B27B]/20 dark:text-[#7FE0B3]',
    cardBg: 'bg-[#ecfdf5] border-[#a7f3d0] dark:bg-[#263F3B] dark:border-[#375C54]',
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
  colorful = false,
  compact = false,
  showSparkline = true,
  sparklineType = 'trend',
}) {
  const styles = TONE_MAP[tone] || TONE_MAP.blue;

  if (loading) {
    return (
      <div className={`rounded-2xl border p-5 shadow-card animate-pulse ${colorful ? styles.cardBg : 'border-line bg-surface-card'}`}>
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
      className={`w-full text-left rounded-2xl ${compact ? 'border-[1.5px] relative p-4 shadow-sm' : 'border p-5 shadow-card'} hover:shadow-cardHover hover:-translate-y-0.5 transition-all duration-200 ${
        colorful ? styles.cardBg : 'border-line bg-surface-card'
      } ${
        onClick ? 'cursor-pointer focus-visible:ring-2 focus-visible:ring-[#4F83CC]/40' : ''
      }`}
    >
      {compact && showSparkline && (
        <svg
          viewBox="0 0 64 40"
          className={`pointer-events-none absolute right-3 top-3 h-8 w-12 ${styles.sparklineColor}`}
          aria-hidden="true"
          focusable="false"
        >
          {sparklineType === 'bars' ? (
            <g fill="currentColor">
              <rect x="3" y="23" width="7" height="13" rx="2" />
              <rect x="15" y="16" width="7" height="20" rx="2" />
              <rect x="27" y="19" width="7" height="17" rx="2" />
              <rect x="39" y="8" width="7" height="28" rx="2" />
              <rect x="51" y="12" width="7" height="24" rx="2" />
            </g>
          ) : (
            <>
              <path
                d={styles.sparklinePath}
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {sparklineType === 'trend-arrow' && (
                <path
                  d="M52 5 L59 5 L59 12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </>
          )}
        </svg>
      )}
      <div className={`flex ${compact ? 'items-center gap-3' : 'items-start justify-between gap-3'}`}>
        {compact && Icon && (
          <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${styles.compactIconBg}`}>
            <Icon className="w-6 h-6" />
          </div>
        )}
        <div className={`${compact ? `min-w-0 flex-1 ${showSparkline ? 'pr-12' : ''}` : 'min-w-0'}`}>
          {!compact && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted truncate">
              {title}
            </p>
          )}
          <div className={`${compact ? '' : 'mt-2'} flex items-baseline gap-2 flex-wrap`}>
            <span className={`${compact ? 'text-[1.65rem]' : 'text-2xl'} font-bold tracking-tight text-ink-primary`}>
              {value}
            </span>
            {badgeText && (
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${styles.badge}`}>
                {badgeText}
              </span>
            )}
          </div>
          {compact && (
            <p className="mt-0.5 text-sm font-semibold text-ink-secondary truncate">
              {title}
            </p>
          )}
          {subtitle && (
            <p className={`${compact ? 'mt-0.5 text-xs' : 'mt-1.5 text-xs'} text-ink-secondary truncate`}>
              {subtitle}
            </p>
          )}
        </div>
        {!compact && Icon && (
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${styles.iconBg}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </Wrapper>
  );
}
