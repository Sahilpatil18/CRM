import React from 'react';
import Badge from '../common/Badge';
import { formatFollowUpDate, getRelativeFollowUpLabel } from '../../data/mockFollowUps';
import { formatPhone } from '../../utils/formatters';
import { IconBuilding, IconCalendar, IconCheck, IconClock, IconPhone, IconUser } from '../common/Icons';

const DATE_CHIP_STYLES = {
  overdue:
    'bg-[#FDF0F0] text-[#A8383B] border-[#F5D0D1] dark:bg-[#D96B6E]/20 dark:text-[#F2A4A6] dark:border-[#D96B6E]/35',
  today:
    'bg-[#EAF3FC] text-[#2B5FA8] border-[#CFE2F7] dark:bg-[#4F83CC]/20 dark:text-[#9CC2F5] dark:border-[#4F83CC]/35',
  upcoming:
    'bg-[#E7F8EF] text-[#1B7448] border-[#BEEBD3] dark:bg-[#38B27B]/20 dark:text-[#7FE0B3] dark:border-[#38B27B]/35',
};

const AVATAR_ACCENT_STYLES = {
  overdue:
    'bg-[#FDF0F0] text-[#B83B3E] border-[#F5D0D1] dark:bg-[#D96B6E]/20 dark:text-[#F2A4A6] dark:border-[#D96B6E]/35',
  today:
    'bg-brand-secondary text-brand-primary border-[#CFE2F7] dark:border-[#4F83CC]/35',
  upcoming:
    'bg-brand-accentSoft text-[#1E7C6C] border-[#C1EAE2] dark:text-[#7CE0CF] dark:border-[#48B8A5]/35',
};

function getInitials(name) {
  const parts = String(name || 'L')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'L';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function FollowUpCard({
  lead,
  category,
  disabled = false,
  onReschedule,
  onMarkDone,
  onViewLead,
}) {
  const isoDate = String(lead.follow_up_at || lead.followUpDate || '').slice(0, 10);
  const relativeLabel = getRelativeFollowUpLabel(isoDate);
  const chipStyle = DATE_CHIP_STYLES[category] || DATE_CHIP_STYLES.today;
  const avatarStyle = AVATAR_ACCENT_STYLES[category] || AVATAR_ACCENT_STYLES.today;
  const ownerName = lead.assigned_to_name || lead.assignedTo;

  return (
    <article className="animate-fade-in group rounded-2xl border border-line bg-surface-card hover:bg-surface-hover/50 p-4 sm:p-5 shadow-card hover:shadow-cardHover hover:-translate-y-0.5 transition-all duration-200 theme-transition">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
          <div
            className={`w-11 h-11 rounded-2xl border font-bold text-sm flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${avatarStyle}`}
          >
            {getInitials(lead.name)}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onViewLead && onViewLead(lead)}
                className="text-base font-bold text-ink-primary hover:text-brand-primary hover:underline text-left truncate max-w-full"
              >
                {lead.name}
              </button>
              <Badge stage={lead.stage} />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
              <a
                href={`tel:${lead.phone}`}
                className="inline-flex items-center gap-1.5 font-semibold text-ink-primary hover:text-brand-primary"
              >
                <IconPhone className="w-3.5 h-3.5 text-brand-primary" />
                <span>{formatPhone(lead.phone)}</span>
              </a>

              {lead.company && (
                <span className="inline-flex items-center gap-1.5 text-ink-secondary truncate max-w-[220px]">
                  <IconBuilding className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  <span className="truncate">{lead.company}</span>
                </span>
              )}

              {ownerName && (
                <span className="inline-flex items-center gap-1 text-ink-muted">
                  <IconUser className="w-3.5 h-3.5 shrink-0" />
                  <span>{ownerName}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between lg:justify-end gap-3.5 pt-3 lg:pt-0 border-t lg:border-t-0 border-line shrink-0">
          <div className="text-left sm:text-right">
            <div className="flex items-center sm:justify-end gap-1.5 text-xs font-bold text-ink-primary">
              <IconCalendar className="w-3.5 h-3.5 text-brand-primary" />
              <span>{formatFollowUpDate(isoDate)}</span>
            </div>
            {relativeLabel && (
              <span
                className={`mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${chipStyle}`}
              >
                <IconClock className="w-3 h-3" />
                <span>{relativeLabel}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onReschedule(lead)}
              className="btn-press inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-line-strong bg-surface-card hover:bg-brand-secondary/70 hover:border-brand-primary/40 hover:text-brand-primary text-xs font-semibold text-ink-primary shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <IconCalendar className="w-3.5 h-3.5" />
              <span>Reschedule</span>
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={() => onMarkDone(lead)}
              className="btn-press inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-accent hover:bg-[#3ca392] text-white text-xs font-semibold shadow-soft disabled:opacity-50 disabled:cursor-not-allowed"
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
