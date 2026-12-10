import React from 'react';
import { IconCalendar, IconClock, IconUser } from './Icons';
import { formatNoteDateTime } from '../data/mockNotes';

export default function NoteCard({ note, leadBadge = null, onClickLead = null }) {
  const { date, time } = formatNoteDateTime(note.createdAt);

  return (
    <article className="animate-fade-in rounded-xl border border-line bg-surface-bg/60 hover:bg-surface-hover/70 p-4 transition-all duration-200 hover:shadow-soft">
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

      <p className="text-sm text-ink-primary leading-relaxed whitespace-pre-line break-words">
        {note.description}
      </p>

      <div className="mt-3 pt-2.5 border-t border-line/80 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink-secondary">
          <span className="w-5 h-5 rounded-full bg-brand-secondary text-brand-primary flex items-center justify-center">
            <IconUser className="w-3 h-3" />
          </span>
          <span>{note.authorName}</span>
        </span>

        <div className="flex items-center gap-3">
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
    </article>
  );
}
