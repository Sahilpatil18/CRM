import React from 'react';
import StatusBadge from './StatusBadge';
import { formatFollowUpDate, getRelativeFollowUpLabel } from '../data/mockFollowUps';
import { IconCalendar, IconCheck, IconClock, IconPhone } from './Icons';

function formatPhone(phone) {
  if (!phone) return '—';
  if (phone.length === 10) {
    return `${phone.slice(0, 5)} ${phone.slice(5)}`;
  }
  return phone;
}

const DATE_CHIP_STYLES = {
  overdue:
    'bg-[#FDF0F0] text-[#A8383B] border-[#F5D0D1] dark:bg-[#D96B6E]/20 dark:text-[#F2A4A6] dark:border-[#D96B6E]/35',
  today:
    'bg-[#EAF3FC] text-[#2B5FA8] border-[#CFE2F7] dark:bg-[#4F83CC]/20 dark:text-[#9CC2F5] dark:border-[#4F83CC]/35',
  upcoming:
    'bg-[#E7F8EF] text-[#1B7448] border-[#BEEBD3] dark:bg-[#38B27B]/20 dark:text-[#7FE0B3] dark:border-[#38B27B]/35',
};

export default function FollowUpCard({
  lead,
  category,
  onReschedule,
  onMarkDone,
  onViewLead,
}) {
  const relativeLabel = getRelativeFollowUpLabel(lead.followUpDate);
  const chipStyle = DATE_CHIP_STYLES[category] || DATE_CHIP_STYLES.today;

  return (
    <article className="animate-fade-in group rounded-2xl border border-line bg-surface-card hover:bg-surface-hover/50 p-4 sm:p-5 shadow-card hover:shadow-cardHover transition-all duration-200 theme-transition">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Lead Identity + Contact + Stage */}
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
          <div className="w-11 h-11 rounded-2xl bg-brand-secondary text-brand-primary font-bold text-sm flex items-center justify-center shrink-0 border border-[#CFE2F7] dark:border-[#4F83CC]/30">
            {(lead.name || 'L')
              .split(' ')
              .slice(0, 2)
              .map((part) => part[0])
              .join('')
              .toUpperCase()}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onViewLead && onViewLead(lead)}
                className="text-base font-bold text-ink-primary hover:text-brand-primary hover:underline text-left truncate max-w-full"
              >
                {lead.name}
              </button>
              <StatusBadge stage={lead.stage} />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink-primary">
                <IconPhone className="w-3.5 h-3.5 text-brand-primary" />
                <span>{formatPhone(lead.phone)}</span>
              </span>

              {lead.company && (
                <span className="text-ink-secondary truncate max-w-[220px]">
                  {lead.company}
                </span>
              )}

              {lead.assignedTo && (
                <span className="text-ink-muted">Owner: {lead.assignedTo}</span>
              )}
            </div>
          </div>
        </div>

        {/* Follow-up Date + Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between lg:justify-end gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-line shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="text-left sm:text-right">
              <div className="flex items-center sm:justify-end gap-1.5 text-xs font-bold text-ink-primary">
                <IconCalendar className="w-3.5 h-3.5 text-brand-primary" />
                <span>{formatFollowUpDate(lead.followUpDate)}</span>
              </div>
              {relativeLabel && (
                <span
                  className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${chipStyle}`}
                >
                  <IconClock className="w-3 h-3" />
                  <span>{relativeLabel}</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onReschedule(lead)}
              className="btn-press inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-line-strong bg-surface-card hover:bg-brand-secondary/70 hover:border-brand-primary/40 hover:text-brand-primary text-xs font-semibold text-ink-primary shadow-sm"
            >
              <IconCalendar className="w-3.5 h-3.5" />
              <span>Reschedule</span>
            </button>

            <button
              type="button"
              onClick={() => onMarkDone(lead)}
              className="btn-press inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-accent hover:bg-[#3ca392] text-white text-xs font-semibold shadow-soft"
            >
              <IconCheck className="w-3.5 h-3.5" />
              <span>Done</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
