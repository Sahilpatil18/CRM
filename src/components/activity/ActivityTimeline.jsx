import React from 'react';
import {
  IconCalendarClock,
  IconCheck,
  IconHistory,
  IconPlus,
  IconStickyNote,
  IconTrendingUp,
} from '../common/Icons';
import { formatDateTimeParts } from '../../utils/formatters';

function getActivityTone(action) {
  if (action === 'Lead Created') {
    return {
      bg: 'bg-[#E7F8EF] text-[#1B7448] border-[#BEEBD3] dark:bg-[#38B27B]/20 dark:text-[#7FE0B3] dark:border-[#38B27B]/35',
      Icon: IconPlus,
    };
  }
  if (action === 'Note Added') {
    return {
      bg: 'bg-[#FFF5E6] text-[#9A5B13] border-[#F9DFBA] dark:bg-[#E09B3D]/20 dark:text-[#F4C47D] dark:border-[#E09B3D]/35',
      Icon: IconStickyNote,
    };
  }
  if (action === 'Follow-up Completed') {
    return {
      bg: 'bg-brand-accentSoft text-[#1D7A6B] border-[#C1EAE2] dark:bg-[#48B8A5]/20 dark:text-[#82DFCF] dark:border-[#48B8A5]/35',
      Icon: IconCheck,
    };
  }
  if (action === 'Follow-up Rescheduled') {
    return {
      bg: 'bg-[#EEF2FF] text-[#4349B0] border-[#D9E0FA] dark:bg-[#6366F1]/20 dark:text-[#B4B9FA] dark:border-[#6366F1]/35',
      Icon: IconCalendarClock,
    };
  }
  return {
    bg: 'bg-brand-secondary text-brand-primary border-[#CFE2F7] dark:border-[#4F83CC]/35',
    Icon: IconTrendingUp,
  };
}

export default function ActivityTimeline({ activities = [] }) {
  return (
    <section
      aria-labelledby="activity-history-heading"
      className="rounded-2xl border border-line bg-surface-card p-6 shadow-card theme-transition"
    >
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-secondary text-brand-primary flex items-center justify-center shrink-0">
            <IconHistory className="w-[18px] h-[18px]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 id="activity-history-heading" className="text-base font-bold text-ink-primary">
                Activity History
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-muted text-ink-secondary">
                {activities.length}
              </span>
            </div>
            <p className="text-xs text-ink-secondary">
              Chronological audit trail of stage updates, notes, and edits.
            </p>
          </div>
        </div>
      </div>

      {activities.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-surface-muted/40 py-8 px-4 text-center">
          <p className="text-sm font-semibold text-ink-primary">No activity recorded yet</p>
          <p className="text-xs text-ink-secondary mt-1">
            Updates to stage, lead fields, follow-ups, and notes will appear here.
          </p>
        </div>
      ) : (
        <ol className="relative space-y-4 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-line">
          {activities.map((activity) => {
            const { bg, Icon } = getActivityTone(activity.action);
            const { date, time } = formatDateTimeParts(activity.createdAt);
            const hasChangeValues = [activity.oldValue, activity.newValue].some(
              (value) => value !== null && value !== undefined
            );

            return (
              <li key={activity.id} className="relative pl-10">
                <span
                  className={`absolute left-0 top-0.5 w-8 h-8 rounded-full border flex items-center justify-center shadow-sm ${bg}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>

                <div className="rounded-xl border border-line bg-surface-bg/60 px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
                      {activity.action}
                    </span>
                    <span className="text-[11px] text-ink-muted">
                      {date} • {time}
                    </span>
                  </div>
                  <p className="text-sm text-ink-primary mt-1 leading-relaxed">
                    {activity.description}
                  </p>
                  {hasChangeValues && (
                    <div className="mt-1 text-[11px] text-ink-secondary">
                      {activity.oldValue !== null && (
                        <p>
                          <strong>Before:</strong> {activity.oldValue}
                        </p>
                      )}
                      {activity.newValue !== null && (
                        <p>
                          <strong>After:</strong> {activity.newValue}
                        </p>
                      )}
                    </div>
                  )}
                  <p className="text-[11px] text-ink-secondary mt-1">
                    By <strong className="font-semibold text-ink-primary">{activity.user}</strong>
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
