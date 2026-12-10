import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNotes } from '../context/NotesContext';
import { useToast } from '../context/ToastContext';
import { IconLoader, IconPlus, IconStickyNote } from './Icons';
import NoteCard from './NoteCard';

export default function NotesSection({ leadId, leadName, compact = false }) {
  const { user } = useAuth();
  const { getNotesByLeadId, addNote } = useNotes();
  const { showToast } = useToast();

  const [noteText, setNoteText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const timerRef = useRef(null);

  const leadNotes = getNotesByLeadId(leadId);
  const canSubmit = noteText.trim().length > 0 && !isSaving && Boolean(leadId);

  useEffect(() => {
    setNoteText('');
    setIsSaving(false);
  }, [leadId]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = noteText.trim();
    if (!trimmed || isSaving || !leadId) return;

    setIsSaving(true);
    timerRef.current = setTimeout(() => {
      const created = addNote({
        leadId,
        description: trimmed,
        authorName: user?.name || 'Sales Executive',
      });

      setIsSaving(false);
      if (created) {
        setNoteText('');
        showToast({
          title: 'Note added',
          message: leadName
            ? `Saved conversation note for ${leadName}.`
            : 'Customer note saved successfully.',
          type: 'success',
        });
      }
    }, 320);
  };

  return (
    <section
      aria-labelledby={`notes-heading-${leadId || 'default'}`}
      className={`rounded-2xl border border-line bg-surface-card shadow-card theme-transition ${
        compact ? 'p-4 sm:p-5' : 'p-6'
      }`}
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-secondary text-brand-primary flex items-center justify-center shrink-0">
            <IconStickyNote className="w-[18px] h-[18px]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2
                id={`notes-heading-${leadId || 'default'}`}
                className="text-base font-bold text-ink-primary"
              >
                Notes
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-muted text-ink-secondary">
                {leadNotes.length}
              </span>
            </div>
            <p className="text-xs text-ink-secondary">
              Log call summaries and key customer takeaways.
            </p>
          </div>
        </div>
      </div>

      {/* Add Note Form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label htmlFor={`note-input-${leadId || 'default'}`} className="sr-only">
            Customer note
          </label>
          <textarea
            id={`note-input-${leadId || 'default'}`}
            rows={compact ? 3 : 4}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            disabled={isSaving || !leadId}
            placeholder="Write your note here..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-line-strong bg-surface-card text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none resize-y min-h-[88px] disabled:opacity-60"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] text-ink-muted">
            Posting as <strong className="text-ink-secondary">{user?.name || 'User'}</strong>
          </span>

          <button
            type="submit"
            disabled={!canSubmit}
            className="btn-press inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-brand-primary hover:bg-brand-primaryHover text-white text-sm font-semibold shadow-soft hover:shadow-card disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-brand-primary"
          >
            {isSaving ? (
              <>
                <IconLoader className="w-4 h-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <IconPlus className="w-4 h-4" />
                <span>Add Note</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Previous Notes (newest first) */}
      <div className="mt-5 pt-4 border-t border-line space-y-3">
        {leadNotes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-surface-muted/40 py-7 px-4 text-center">
            <p className="text-sm font-semibold text-ink-primary">No notes yet</p>
            <p className="text-xs text-ink-secondary mt-1">
              Add your first note above to remember what was discussed with this customer.
            </p>
          </div>
        ) : (
          leadNotes.map((note) => <NoteCard key={note.id} note={note} />)
        )}
      </div>
    </section>
  );
}
