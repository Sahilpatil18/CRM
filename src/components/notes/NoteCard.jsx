import React from 'react';
import { IconCalendar, IconClock, IconUser } from '../common/Icons';
import { formatNoteDateTime } from '../../data/mockNotes';

export default function NoteCard({ note, leadBadge = null, onClickLead = null }) {
  const { date, time } = formatNoteDateTime(note.createdAt || note.date);
  const content = note.description ?? note.text ?? '';
  const author = note.authorName ?? note.author ?? 'Sales Executive';

  return (
    <article className="animate-fade-in rounded-xl border border-line bg-surface-bg/70 hover:bg-surface-hover/80 p-4 transition-all duration-200 hover:shadow-soft">
      {leadBadge && (
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClickLead}
            disabled={!onClickLead}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-brand-secondary text-brand-primary border border-[#CFE2F7] dark:border-[#4F83CC]/35 ${
              onClickLead ? 'hover:bg-brand-primary hover:text-white cursor-pointer' : 'cursor-default'
            }`}
          >
            <span>{leadBadge.name}</span>
            {leadBadge.company && (
              <span className="opacity-75 font-normal">• {leadBadge.company}</span>
            )}
          </button>
        </div>
      )}

      {/* Header row: Author + Date & Time */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-line/70">
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-ink-primary">
          <span className="w-6 h-6 rounded-full bg-brand-secondary text-brand-primary flex items-center justify-center shrink-0">
            <IconUser className="w-3.5 h-3.5" />
          </span>
          <span>{author}</span>
        </span>

        <div className="flex items-center gap-3 text-[11px] font-medium text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <IconCalendar className="w-3.5 h-3.5 text-brand-primary/80" />
            <span>{date}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <IconClock className="w-3.5 h-3.5 text-brand-accent" />
            <span>{time}</span>
          </span>
        </div>
      </div>

      {/* Note content */}
      <p className="text-sm text-ink-primary leading-relaxed whitespace-pre-line break-words">
        {content}
      </p>
    </article>
  );
}
