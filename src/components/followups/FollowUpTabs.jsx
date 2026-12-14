import React from 'react';
import { IconAlertTriangle, IconCalendar, IconCalendarClock } from '../common/Icons';

const FOLLOW_UP_TAB_ITEMS = [
  {
    key: 'overdue',
    label: 'Overdue',
    description: 'Scheduled before today',
    tone: 'red',
  },
  {
    key: 'today',
    label: 'Today',
    description: 'Due for callback today',
    tone: 'blue',
  },
  {
    key: 'upcoming',
    label: 'Upcoming',
    description: 'Tomorrow through next 7 days',
    tone: 'green',
  },
];

const TAB_TONE_STYLES = {
  red: {
    activeCard:
      'border-[#F2B8BA] bg-[#FDF0F0] text-[#A8383B] shadow-soft ring-2 ring-[#D95357]/15 dark:border-[#D96B6E]/50 dark:bg-[#D96B6E]/20 dark:text-[#F6C2C3]',
    inactiveCard:
      'border-line bg-surface-card text-ink-secondary hover:bg-[#FDF0F0]/60 hover:border-[#F5D0D1] dark:hover:bg-[#D96B6E]/10',
    badgeActive:
      'bg-[#D95357] text-white dark:bg-[#D96B6E] dark:text-slate-950',
    badgeInactive:
      'bg-[#FDF0F0] text-[#A8383B] border border-[#F5D0D1] dark:bg-[#D96B6E]/20 dark:text-[#F2A4A6] dark:border-[#D96B6E]/35',
    iconColor: 'text-[#D95357] dark:text-[#F2A4A6]',
  },
  blue: {
    activeCard:
      'border-[#BBD7F6] bg-[#EAF3FC] text-[#2B5FA8] shadow-soft ring-2 ring-[#4F83CC]/20 dark:border-[#6B9CE2]/50 dark:bg-[#4F83CC]/20 dark:text-[#CFE2F7]',
    inactiveCard:
      'border-line bg-surface-card text-ink-secondary hover:bg-[#EAF3FC]/60 hover:border-[#CFE2F7] dark:hover:bg-[#4F83CC]/10',
    badgeActive:
      'bg-[#4F83CC] text-white dark:bg-[#6B9CE2] dark:text-slate-950',
    badgeInactive:
      'bg-[#EAF3FC] text-[#2B5FA8] border border-[#CFE2F7] dark:bg-[#4F83CC]/20 dark:text-[#9CC2F5] dark:border-[#4F83CC]/35',
    iconColor: 'text-[#4F83CC] dark:text-[#9CC2F5]',
  },
  green: {
    activeCard:
      'border-[#B8E6D0] bg-[#E7F8EF] text-[#1B7448] shadow-soft ring-2 ring-[#2AA86B]/15 dark:border-[#38B27B]/50 dark:bg-[#38B27B]/20 dark:text-[#B9F0D6]',
    inactiveCard:
      'border-line bg-surface-card text-ink-secondary hover:bg-[#E7F8EF]/60 hover:border-[#BEEBD3] dark:hover:bg-[#38B27B]/10',
    badgeActive:
      'bg-[#2AA86B] text-white dark:bg-[#38B27B] dark:text-slate-950',
    badgeInactive:
      'bg-[#E7F8EF] text-[#1B7448] border border-[#BEEBD3] dark:bg-[#38B27B]/20 dark:text-[#7FE0B3] dark:border-[#38B27B]/35',
    iconColor: 'text-[#2AA86B] dark:text-[#7FE0B3]',
  },
};

const TAB_ICONS = {
  overdue: IconAlertTriangle,
  today: IconCalendarClock,
  upcoming: IconCalendar,
};

export { FOLLOW_UP_TAB_ITEMS };

export default function FollowUpTabs({ activeTab, onChangeTab, counts, loading = false }) {
  return (
    <div
      role="tablist"
      aria-label="Follow-up schedule categories"
      className="grid grid-cols-1 sm:grid-cols-3 gap-3.5"
    >
      {FOLLOW_UP_TAB_ITEMS.map((tab) => {
        const isActive = activeTab === tab.key;
        const tone = TAB_TONE_STYLES[tab.tone] || TAB_TONE_STYLES.blue;
        const Icon = TAB_ICONS[tab.key] || IconCalendar;
        const count = counts[tab.key] ?? 0;

        return (
          <button
            key={tab.key}
            role="tab"
            type="button"
            id={`followup-tab-${tab.key}`}
            aria-selected={isActive}
            aria-controls={`followup-panel-${tab.key}`}
            onClick={() => onChangeTab(tab.key)}
            className={`btn-press group flex items-center justify-between gap-3 p-4 rounded-2xl border text-left transition-all duration-200 hover:-translate-y-0.5 ${
              isActive ? tone.activeCard : tone.inactiveCard
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-surface-card/95 border border-line/70 shadow-sm transition-transform duration-200 group-hover:scale-105 ${tone.iconColor}`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight">{tab.label}</p>
                <p className="text-[11px] opacity-80 mt-0.5 truncate">{tab.description}</p>
              </div>
            </div>

            <span
              className={`inline-flex items-center justify-center min-w-[2.1rem] h-7 px-2.5 rounded-full text-xs font-bold transition-colors duration-200 ${
                isActive ? tone.badgeActive : tone.badgeInactive
              }`}
            >
              {loading ? '—' : count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
