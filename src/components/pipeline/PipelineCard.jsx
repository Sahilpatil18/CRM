import React from 'react';
import { IconBuilding, IconCalendar, IconUser } from '../common/Icons';
import { formatDisplayDate, formatINR, isOverdueLead } from '../../utils/formatters';

export default function PipelineCard({
  lead,
  isDragging = false,
  onDragStart,
  onDragEnd,
  onOpenLead,
}) {
  const overdue = isOverdueLead(lead);

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, lead)}
      onDragEnd={onDragEnd}
      onClick={() => onOpenLead(lead.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenLead(lead.id);
        }
      }}
      className={`group rounded-xl border p-3.5 bg-surface-card shadow-sm hover:shadow-cardHover transition-all duration-150 cursor-grab active:cursor-grabbing select-none ${
        overdue
          ? 'border-[#F2B8BA] bg-[#FDF6F6] dark:border-[#D96B6E]/45 dark:bg-[#D96B6E]/10'
          : 'border-line hover:border-brand-primary/40'
      } ${isDragging ? 'opacity-50 scale-[0.98] ring-2 ring-brand-primary/40' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-bold text-ink-primary group-hover:text-brand-primary transition-colors truncate">
          {lead.name}
        </p>
        {overdue && (
          <span className="shrink-0 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#FDF0F0] text-[#B83B3E] border border-[#F5D0D1] dark:bg-[#D96B6E]/25 dark:text-[#F6C2C3] dark:border-[#D96B6E]/40">
            Overdue
          </span>
        )}
      </div>

      {lead.company && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-secondary truncate">
          <IconBuilding className="w-3.5 h-3.5 text-ink-muted shrink-0" />
          <span className="truncate">{lead.company}</span>
        </p>
      )}

      <div className="mt-3 pt-2.5 border-t border-line/80 flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-ink-primary">
          {formatINR(lead.expectedValue)}
        </span>

        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
            overdue
              ? 'bg-[#FDF0F0] text-[#A8383B] dark:bg-[#D96B6E]/25 dark:text-[#F6C2C3]'
              : 'bg-surface-muted text-ink-secondary'
          }`}
          title={overdue ? 'Overdue follow-up' : 'Next follow-up'}
        >
          <IconCalendar className="w-3 h-3 shrink-0" />
          <span>{lead.followUpDate ? formatDisplayDate(lead.followUpDate) : 'No follow-up'}</span>
        </span>
      </div>

      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-muted">
        <IconUser className="w-3 h-3 shrink-0" />
        <span className="truncate">{lead.assignedTo || 'Unassigned'}</span>
      </div>
    </div>
  );
}
